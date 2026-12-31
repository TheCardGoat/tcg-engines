"""Evaluation contract tests using deterministic fake bridge outcomes."""

from __future__ import annotations

import contextlib
import hashlib
import io
import json
import math
import tempfile
import unittest
import zlib
from pathlib import Path
from unittest.mock import patch

import numpy as np

import eval_ladder
from deck_pools import evaluation_pairings
from evaluation import (
    checkpoint_metadata,
    evaluate_panel,
    load_checkpoint,
    make_panel,
    paired_score_interval,
    read_checkpoint,
    selection_decision,
    validate_panel,
)


def outcome(returns=(1, -1), reason="natural", conceded=None):
    return {"r": list(returns), "steps": 60, "terminationReason": reason, "forcedConcede": conceded}


def resealed(panel):
    """A manifest whose identifier was recomputed after its pairs changed."""
    content = {key: value for key, value in panel.items() if key != "panel_id"}
    encoded = json.dumps(content, sort_keys=True, separators=(",", ":")).encode()
    return {**content, "panel_id": hashlib.sha256(encoded).hexdigest()}


class FakeBridge:
    def __init__(self, factory=None):
        self.requests = []
        self.uploads = []
        self.factory = factory or (lambda _params, _index: outcome())
        self.closed = False

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        self.closed = True

    def close(self):
        self.closed = True

    def ping(self):
        return "test-server"

    def info(self):
        return {"observationShape": [2], "actionSpaceSize": 3}

    def bulk_self_play(self, params):
        self.requests.append(params)
        return {"outcomes": [self.factory(params, index) for index in range(params["games"])]}

    def load_policy(self, weights, obs_size, *, hidden, compress, action_encoding_version=1, ordinary_action_temperature=1.0):
        self.uploads.append(weights.copy())
        return f"policy-{len(self.uploads)}"


class EvaluationPanelTests(unittest.TestCase):
    def test_panel_covers_nine_pairs_and_keeps_both_seats_on_the_same_seeds(self):
        panel = make_panel("fixed", games=180, max_steps=400)
        client = FakeBridge()
        result = evaluate_panel(client, {"linear": "candidate"}, "random", panel)
        self.assertEqual(len(client.requests), 18)
        self.assertEqual(result["games"], 180)
        self.assertEqual(result["valid_games"], 180)
        self.assertEqual(result["paired_samples"], 90)
        self.assertEqual(result["wins"], 90)
        self.assertEqual(result["losses"], 90)
        self.assertEqual(result["score"], 0.5)
        self.assertEqual(result["paired_scores"], [0.5] * 90)
        self.assertEqual(len(result["per_pairing"]), 9)
        self.assertEqual(result["per_seat"]["0"]["wins"], 90)
        self.assertEqual(result["per_seat"]["1"]["losses"], 90)
        for index, decks in enumerate(evaluation_pairings()):
            first, second = client.requests[2 * index:2 * index + 2]
            self.assertEqual(first["pairings"], [list(decks)])
            self.assertEqual(second["pairings"], first["pairings"])
            self.assertEqual(first["seed"], second["seed"])
            self.assertEqual(first["games"], second["games"])
            self.assertEqual(first["maxSteps"], 400)
            self.assertEqual(first["seatPolicies"], list(reversed(second["seatPolicies"])))

    def test_parallel_workers_reproduce_the_sequential_report(self):
        # Outcomes follow the deck pair, seed and game index alone.
        def factory(params, index):
            checksum = zlib.crc32(f'{params["seed"]}:{index}'.encode())
            return outcome((1, -1) if checksum % 5 < 3 else (-1, 1) if checksum % 5 < 4 else (0, 0))

        panel = make_panel("parallel", games=180, max_steps=400)
        sequential = FakeBridge(factory)
        expected = evaluate_panel(sequential, {"linear": "candidate"}, "random", panel)

        pool = [FakeBridge(factory) for _ in range(4)]
        extras = pool[1:]
        loaded = []

        def seat_loader(bridge):
            loaded.append(bridge)
            # A loaded policy id belongs to one bridge, so each bridge gets its own.
            return {"linear": f"candidate-{len(loaded)}"}, "random"

        result = evaluate_panel(pool[0], {"linear": "candidate"}, "random", panel, workers=4,
                                seat_loader=seat_loader, client_factory=lambda: extras.pop(0))
        self.assertEqual(result, expected)
        self.assertEqual(loaded, pool[1:])
        self.assertFalse(pool[0].closed)
        self.assertTrue(all(bridge.closed for bridge in pool[1:]))

        def name(seat):
            return seat["linear"] if isinstance(seat, dict) else seat

        def shape(requests):
            return [(r["seed"], tuple("candidate" if name(s).startswith("candidate") else name(s) for s in r["seatPolicies"]))
                    for r in requests]

        played = [request for bridge in pool for request in bridge.requests]
        self.assertEqual(len(played), 18)
        self.assertCountEqual(shape(played), shape(sequential.requests))
        for bridge in pool[1:]:
            self.assertEqual({name(s) for r in bridge.requests for s in r["seatPolicies"]},
                             {f"candidate-{loaded.index(bridge) + 1}", "random"})

    def test_parallel_named_strategies_need_no_loader_and_bad_worker_counts_are_rejected(self):
        def factory(params, index):
            return outcome((1, -1) if zlib.crc32(f'{params["seed"]}:{index}'.encode()) % 2 else (-1, 1))

        panel = make_panel("parallel", 18)
        expected = evaluate_panel(FakeBridge(factory), "candidate", "random", panel)
        # More workers than legs: one leg per bridge.
        pool = [FakeBridge(factory) for _ in range(18)]
        extras = pool[1:]
        result = evaluate_panel(pool[0], "candidate", "random", panel, workers=50,
                                client_factory=lambda: extras.pop(0))
        self.assertEqual(result, expected)
        self.assertEqual([len(bridge.requests) for bridge in pool], [1] * 18)
        for workers in (0, -1, 1.5, True):
            with self.subTest(workers=workers), self.assertRaisesRegex(ValueError, "workers"):
                evaluate_panel(FakeBridge(factory), "candidate", "random", panel, workers=workers)

    def test_parallel_checkpoint_seats_require_a_loader(self):
        with self.assertRaisesRegex(ValueError, "seat_loader"):
            evaluate_panel(FakeBridge(), {"linear": "candidate"}, "random", make_panel("parallel", 18), workers=2)

    def test_selection_and_holdout_have_disjoint_namespaces(self):
        selection = make_panel("same-seed", 18, purpose="selection")
        holdout = make_panel("same-seed", 18, purpose="holdout")
        self.assertNotEqual(selection["panel_id"], holdout["panel_id"])
        self.assertTrue(set(pair["seed_base"] for pair in selection["pairings"]).isdisjoint(
            pair["seed_base"] for pair in holdout["pairings"]
        ))
        self.assertEqual(selection, make_panel("same-seed", 18, purpose="selection"))

    def test_rejects_unbalanced_counts_and_changed_manifests(self):
        for games in (0, 2, 19, 200, True):
            with self.subTest(games=games), self.assertRaises(ValueError):
                make_panel("test", games)
        panel = make_panel("test", 18)
        panel["pairings"][0]["seed_base"] = "changed"
        with self.assertRaisesRegex(ValueError, "identifier"):
            validate_panel(panel)

    def test_a_wider_pool_panels_every_pair_once_and_needs_whole_legs(self):
        pairs = evaluation_pairings("extended")
        for games in (18, 341, 343, 684.0, True):
            with self.subTest(games=games), self.assertRaisesRegex(ValueError, "multiple of 342"):
                make_panel("wide", games, deck_pool="extended")
        client = FakeBridge()
        panel = make_panel("wide", 684, deck_pool="extended")
        result = evaluate_panel(client, {"linear": "candidate"}, "random", panel)
        self.assertEqual(panel["deck_pool"], "extended")
        self.assertEqual(len(client.requests), 342)
        self.assertEqual([request["pairings"][0] for request in client.requests[::2]], [list(pair) for pair in pairs])
        self.assertEqual(result["games"], 684)
        self.assertEqual(result["paired_samples"], 342)
        self.assertEqual(result["score"], 0.5)

    def test_a_panel_must_hold_exactly_its_pools_pairs(self):
        panel = make_panel("drop", 342, deck_pool="extended")
        validate_panel(panel)
        missing = resealed({**panel, "pairings": panel["pairings"][1:]})
        with self.assertRaisesRegex(ValueError, "every deck pair"):
            validate_panel(missing)
        # Manifests written before pools existed cover the tournament decks.
        legacy = resealed({key: value for key, value in make_panel("old", 18).items() if key != "deck_pool"})
        validate_panel(legacy)
        with self.assertRaisesRegex(ValueError, "every deck pair"):
            validate_panel(resealed({**legacy, "pairings": legacy["pairings"][1:]}))
        with self.assertRaisesRegex(ValueError, "unknown deck pool"):
            validate_panel(resealed({**panel, "deck_pool": "myths"}))

    def test_harness_failures_are_excluded_and_block_selection(self):
        def factory(params, index):
            if index == 0:
                return outcome((0, 0), "max_steps")
            if index == 1:
                return outcome((-1, 1), "forced_concede", "p1")
            return outcome()

        result = evaluate_panel(FakeBridge(factory), "candidate", "random", make_panel("test", 54))
        self.assertEqual(result["games"], 54)
        self.assertEqual(result["valid_games"], 18)
        self.assertEqual(result["invalid_games"], 36)
        self.assertEqual(result["terminal_reasons"], {"max_steps": 18, "forced_concede": 18, "natural": 18})
        self.assertEqual(result["forced_concede_seats"]["p1"], 18)
        self.assertEqual(result["draws"], 0)
        self.assertEqual(result["paired_samples"], 9)
        decision = selection_decision(result)
        self.assertFalse(decision["promote"])
        self.assertEqual(decision["reason"], "invalid_evaluation_games")

    def test_missing_terminal_metadata_is_invalid(self):
        result = evaluate_panel(
            FakeBridge(lambda _params, _index: {"r": [1, -1], "steps": 60}),
            "candidate", "random", make_panel("test", 18),
        )
        self.assertEqual(result["invalid_games"], 18)
        self.assertEqual(result["valid_games"], 0)
        self.assertIsNone(result["score"])
        self.assertEqual(result["score_interval"], [0, 1])

    def test_natural_draws_score_half_and_invalid_returns_are_rejected(self):
        draw = evaluate_panel(FakeBridge(lambda _params, _index: outcome((0, 0))),
                              "candidate", "random", make_panel("draw", 18))
        self.assertEqual(draw["draws"], 18)
        self.assertEqual(draw["score"], 0.5)
        invalid = evaluate_panel(FakeBridge(lambda _params, _index: outcome((1, 1))),
                                 "candidate", "random", make_panel("invalid", 18))
        self.assertEqual(invalid["invalid_games"], 18)

    def test_statistical_gate_uses_seed_pairs_and_a_nonzero_interval(self):
        radius = math.sqrt(math.log(40) / 200)
        np.testing.assert_allclose(paired_score_interval([1] * 100), [1 - radius, 1])
        low, high = paired_score_interval([0.5] * 100)
        self.assertLess(low, 0.5)
        self.assertGreater(high, 0.5)
        self.assertEqual(paired_score_interval([]), [0, 1])

        def win(params, _index):
            return outcome((1, -1) if params["seatPolicies"][0] == "candidate" else (-1, 1))

        result = evaluate_panel(FakeBridge(win), "candidate", "random", make_panel("win", 180))
        self.assertTrue(selection_decision(result)["promote"])
        self.assertFalse(selection_decision(result, min_improvement=0.4)["promote"])
        insufficient = evaluate_panel(FakeBridge(), "candidate", "random", make_panel("tie", 180))
        self.assertFalse(selection_decision(insufficient)["promote"])

    def test_short_bridge_response_fails_instead_of_changing_the_sample_size(self):
        client = FakeBridge()
        client.bulk_self_play = lambda _params: {"outcomes": []}
        with self.assertRaisesRegex(ValueError, "game count"):
            evaluate_panel(client, "candidate", "random", make_panel("test", 18))


class CheckpointEvidenceTests(unittest.TestCase):
    def test_mulligan_temperature_changes_policy_identity_and_is_passed_to_bridge(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "weights.npz"
            weights = np.arange(6, dtype=np.float32).reshape(3, 2)
            np.savez_compressed(path, weights=weights, obs_size=2, hidden=0)
            legacy = checkpoint_metadata(path)
            np.savez_compressed(path, weights=weights, obs_size=2, hidden=0, mulligan_temperature=12.0)
            seat, calibrated = load_checkpoint(FakeBridge(), path)
            self.assertEqual(seat, {"linear": "policy-1", "mulliganTemperature": 12.0})
            self.assertEqual(calibrated["mulligan_temperature"], 12.0)
            self.assertNotEqual(calibrated["policy_sha256"], legacy["policy_sha256"])
            for bad in (0.5, float("nan"), float("inf"), [2.0]):
                np.savez_compressed(path, weights=weights, obs_size=2, hidden=0, mulligan_temperature=bad)
                with self.assertRaisesRegex(ValueError, "mulligan_temperature"):
                    checkpoint_metadata(path)

    def test_metadata_matches_the_exact_uploaded_weights_and_file(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "weights.npz"
            weights = np.arange(6, dtype=np.float32).reshape(3, 2)
            np.savez_compressed(path, weights=weights, obs_size=2, hidden=0)
            client = FakeBridge()
            seat, metadata = load_checkpoint(client, path, expected_obs_size=2, expected_num_actions=3)
            self.assertEqual(seat, {"linear": "policy-1"})
            self.assertEqual(metadata, checkpoint_metadata(path))
            self.assertEqual(metadata["file_sha256"], hashlib.sha256(path.read_bytes()).hexdigest())
            self.assertEqual(metadata["weights_sha256"], hashlib.sha256(weights.tobytes()).hexdigest())
            np.testing.assert_array_equal(client.uploads[0], weights)
            with self.assertRaisesRegex(ValueError, "observation width"):
                load_checkpoint(client, path, expected_obs_size=3)
            with self.assertRaisesRegex(ValueError, "action count"):
                load_checkpoint(client, path, expected_num_actions=4)

    def test_a_checkpoint_read_once_loads_as_read_even_if_the_file_changes(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "weights.npz"
            weights = np.arange(6, dtype=np.float32).reshape(3, 2)
            np.savez_compressed(path, weights=weights, obs_size=2, hidden=0)
            saved = read_checkpoint(path)
            np.savez_compressed(path, weights=weights + 1, obs_size=2, hidden=0)
            client = FakeBridge()
            _seat, metadata = load_checkpoint(client, path, checkpoint=saved)
            # A second bridge of a parallel panel executes the first read.
            np.testing.assert_array_equal(client.uploads[0], weights)
            self.assertEqual(metadata["file_sha256"], saved[1]["file_sha256"])
            self.assertNotEqual(metadata["file_sha256"], checkpoint_metadata(path)["file_sha256"])

    def test_cli_writes_head_to_head_result_and_closes_its_actual_client(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "weights.npz"
            output = Path(directory) / "holdout.json"
            np.savez_compressed(path, weights=np.zeros((3, 2), dtype=np.float32), obs_size=2, hidden=0)
            client = FakeBridge()
            argv = ["eval_ladder.py", "--weights", str(path), "--vs-weights", str(path),
                    "--opponents", "", "--games", "18", "--purpose", "holdout", "--output", str(output)]
            with (patch("sys.argv", argv), patch.object(eval_ladder, "BridgeClient", return_value=client),
                  patch.object(eval_ladder, "source_metadata", return_value={"source_sha256": "fixed"}),
                  contextlib.redirect_stdout(io.StringIO())):
                eval_ladder.main()
            report = json.loads(output.read_text())
            self.assertEqual(report["head_to_head"]["games"], 18)
            self.assertEqual(report["panel"]["purpose"], "holdout")
            self.assertFalse(report["decision"]["promote"])
            self.assertTrue(report["checkpoints_unchanged"])
            self.assertTrue(report["source_unchanged"])
            self.assertTrue(client.closed)

    def test_cli_builds_a_wider_pool_panel_on_request(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "weights.npz"
            output = Path(directory) / "wide.json"
            np.savez_compressed(path, weights=np.zeros((3, 2), dtype=np.float32), obs_size=2, hidden=0)
            client = FakeBridge()
            argv = ["eval_ladder.py", "--weights", str(path), "--vs-weights", str(path),
                    "--opponents", "", "--deck-pool", "extended", "--games", "342", "--output", str(output)]
            with (patch("sys.argv", argv), patch.object(eval_ladder, "BridgeClient", return_value=client),
                  patch.object(eval_ladder, "source_metadata", return_value={"source_sha256": "fixed"}),
                  contextlib.redirect_stdout(io.StringIO())):
                eval_ladder.main()
            report = json.loads(output.read_text())
            self.assertEqual(report["panel"]["deck_pool"], "extended")
            self.assertEqual(report["head_to_head"]["games"], 342)
            self.assertEqual(report["head_to_head"]["paired_samples"], 171)


if __name__ == "__main__":
    unittest.main()
