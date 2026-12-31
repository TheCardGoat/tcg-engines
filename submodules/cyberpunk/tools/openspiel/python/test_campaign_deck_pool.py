"""Deck-pool wiring of the campaign worker; no engine or training processes."""

from __future__ import annotations

import tempfile
import unittest
from collections import Counter
from pathlib import Path
from unittest.mock import patch

import numpy as np

import campaign
from bridge_client import BridgeClient
from deck_pools import DECK_POOLS, chunk_pairings, evaluation_pairings
from evaluation import make_panel


class RecordingClient:
    """Numbers its uploads per bridge, as a real bridge numbers policy ids."""

    def __init__(self) -> None:
        self.requests: list[dict] = []
        self.uploads: list[np.ndarray] = []

    def load_policy(self, weights, obs_size, *, hidden, compress, action_encoding_version=1,
                    ordinary_action_temperature=1.0):
        self.uploads.append(weights.copy())
        return f"policy-{len(self.uploads)}"

    def bulk_self_play(self, params):
        self.requests.append(params)
        return {"outcomes": [{"r": [1, -1], "steps": 2, "trajectory": []} for _ in range(params["games"])]}


def checkpoint(directory: str, name: str, value: float) -> Path:
    path = Path(directory) / name
    np.savez_compressed(path, weights=np.full((2, 2), value, dtype=np.float32), obs_size=2, hidden=0)
    return path


class CampaignDeckPoolTests(unittest.TestCase):
    def test_generation_requests_the_workers_pool_in_its_chunk_order(self):
        with tempfile.TemporaryDirectory() as directory:
            client = RecordingClient()
            task = {
                "weights_path": str(checkpoint(directory, "iter.npz", 0.0)), "games_self": 3,
                "games_vs_random": 0, "games_as_random": 0, "games_vs_greedy": 2,
                "games_vs_oracle": 0, "games_as_oracle": 0, "seed_base": "train:7:1:0",
            }
            with patch.dict(campaign._WORKER,
                            {"client": client, "deck_pool": "extended", "max_steps": 500, "league_path": ""},
                            clear=True):
                campaign._generate_chunk(task)
        self.assertEqual(len(client.requests), 2)
        self.assertEqual(client.requests[0]["pairings"], chunk_pairings("extended", "train:7:1:0:self"))
        self.assertEqual(client.requests[1]["pairings"], chunk_pairings("extended", "train:7:1:0:greedy"))
        self.assertNotEqual(client.requests[0]["pairings"], client.requests[1]["pairings"])
        self.assertEqual(sorted(map(tuple, client.requests[0]["pairings"])), sorted(evaluation_pairings("extended")))

    def test_a_worker_without_a_pool_keeps_the_tournament_decks(self):
        with tempfile.TemporaryDirectory() as directory:
            client = RecordingClient()
            task = {
                "weights_path": str(checkpoint(directory, "iter.npz", 0.0)), "games_self": 6,
                "games_vs_random": 0, "games_as_random": 0, "games_vs_greedy": 0,
                "games_vs_oracle": 0, "games_as_oracle": 0, "seed_base": "train:7:1:0",
            }
            with patch.dict(campaign._WORKER, {"client": client, "max_steps": 500, "league_path": ""}, clear=True):
                campaign._generate_chunk(task)
        self.assertEqual(len(client.requests[0]["pairings"]), 6)
        self.assertTrue(all(pair[0] != pair[1] for pair in client.requests[0]["pairings"]))

    def test_parallel_evaluation_loads_both_seats_on_every_extra_bridge(self):
        with tempfile.TemporaryDirectory() as directory:
            client = RecordingClient()
            task = {
                "candidate_path": str(checkpoint(directory, "candidate.npz", 0.0)), "opponent": "incumbent",
                "opponent_weights_path": str(checkpoint(directory, "champion.npz", 1.0)),
                "panel": make_panel("wide", 342, deck_pool="extended"), "confidence": 0.95,
            }
            with (patch.dict(campaign._WORKER, {"client": client, "eval_workers": 4}, clear=True),
                  patch.object(campaign, "evaluate_panel", return_value={"score": 0.5}) as evaluate):
                result = campaign._evaluate_chunk(task)
            self.assertEqual(result, {"score": 0.5, "opponent": "incumbent"})
            # The caller's bridge loaded each checkpoint once, for its own legs.
            self.assertEqual(evaluate.call_args.args[1:4], (
                {"linear": "policy-1"}, {"linear": "policy-2"}, task["panel"],
            ))
            options = evaluate.call_args.kwargs
            self.assertEqual(options["workers"], 4)
            self.assertIs(options["client_factory"], BridgeClient)
            extra = RecordingClient()
            self.assertEqual(options["seat_loader"](extra), ({"linear": "policy-1"}, {"linear": "policy-2"}))
            self.assertEqual(len(extra.uploads), 2)

    def test_greedy_games_play_both_learner_seats(self):
        with tempfile.TemporaryDirectory() as directory:
            client = RecordingClient()
            task = {
                "weights_path": str(checkpoint(directory, "iter.npz", 0.0)), "games_self": 0,
                "games_vs_random": 0, "games_as_random": 0, "games_vs_greedy": 3,
                "games_as_greedy": 2, "games_vs_oracle": 0, "games_as_oracle": 0, "seed_base": "train:7:1:0",
            }
            with patch.dict(campaign._WORKER,
                            {"client": client, "deck_pool": "extended", "max_steps": 500, "league_path": ""},
                            clear=True):
                result = campaign._generate_chunk(task)
        self.assertEqual(
            [(request["seatPolicies"], request["games"]) for request in client.requests],
            [([{"linear": "policy-1"}, "greedy"], 3), (["greedy", {"linear": "policy-1"}], 2)],
        )
        self.assertEqual(result["games"], 5)
        self.assertEqual(sorted({record["kind"] for record in result["records"]}), ["as_greedy", "vs_greedy"])

    def test_an_opponents_two_slices_draw_the_same_pairs(self):
        with tempfile.TemporaryDirectory() as directory:
            client = RecordingClient()
            task = {
                "weights_path": str(checkpoint(directory, "iter.npz", 0.0)), "games_self": 0,
                "games_vs_random": 2, "games_as_random": 2, "games_vs_greedy": 5,
                "games_as_greedy": 4, "games_vs_oracle": 1, "games_as_oracle": 1, "seed_base": "train:7:1:0",
            }
            with patch.dict(campaign._WORKER,
                            {"client": client, "deck_pool": "extended", "max_steps": 500, "league_path": ""},
                            clear=True):
                campaign._generate_chunk(task)
        requests = {request["seed"].rsplit(":", 1)[1]: request for request in client.requests}
        self.assertEqual(sorted(requests), ["as_greedy", "as_oracle", "as_random", "vs_greedy", "vs_oracle", "vs_random"])
        for opponent in ("random", "greedy", "oracle"):
            first, second = requests[f"vs_{opponent}"], requests[f"as_{opponent}"]
            self.assertEqual(first["pairings"], second["pairings"])
            # Same pairs, other seat, and different games.
            self.assertEqual(first["seatPolicies"][0], second["seatPolicies"][1])
            self.assertEqual(first["seatPolicies"][1], second["seatPolicies"][0])
            self.assertEqual(second["seatPolicies"][1], {"linear": "policy-1"})
        self.assertNotEqual(requests["vs_greedy"]["seed"], requests["as_greedy"]["seed"])
        # Different opponents still draw different pairs.
        self.assertNotEqual(requests["vs_greedy"]["pairings"], requests["vs_random"]["pairings"])

    def test_a_full_deal_meets_greedy_with_every_deck_as_often(self):
        # Seat 0 alone meets greedy with the first deck of the pool in 18 of the
        # 171 pairs and with the last deck in 1.
        with tempfile.TemporaryDirectory() as directory:
            client = RecordingClient()
            task = {
                "weights_path": str(checkpoint(directory, "iter.npz", 0.0)), "games_self": 0,
                "games_vs_random": 0, "games_as_random": 0, "games_vs_greedy": 171,
                "games_as_greedy": 171, "games_vs_oracle": 0, "games_as_oracle": 0, "seed_base": "train:7:1:0",
            }
            with patch.dict(campaign._WORKER,
                            {"client": client, "deck_pool": "extended", "max_steps": 500, "league_path": ""},
                            clear=True):
                result = campaign._generate_chunk(task)
        played = Counter()
        for request, learner_seat in zip(client.requests, (0, 1)):
            for pair in request["pairings"]:
                played[pair[learner_seat]] += 1
        self.assertEqual(len(played), len(DECK_POOLS["extended"]))
        self.assertEqual(set(played.values()), {19})
        self.assertEqual(result["games"], 342)

    def test_a_task_without_greedy_games_sends_no_greedy_request(self):
        with tempfile.TemporaryDirectory() as directory:
            client = RecordingClient()
            task = {
                "weights_path": str(checkpoint(directory, "iter.npz", 0.0)), "games_self": 2,
                "games_vs_random": 0, "games_as_random": 0, "games_vs_greedy": 0,
                "games_vs_oracle": 0, "games_as_oracle": 0, "seed_base": "train:7:1:0",
            }
            with patch.dict(campaign._WORKER,
                            {"client": client, "deck_pool": "extended", "max_steps": 500, "league_path": ""},
                            clear=True):
                result = campaign._generate_chunk(task)
        self.assertEqual(len(client.requests), 1)
        self.assertEqual(result["games"], 2)

    def test_parallel_evaluation_reads_each_checkpoint_once(self):
        with tempfile.TemporaryDirectory() as directory:
            client = RecordingClient()
            task = {
                "candidate_path": str(checkpoint(directory, "candidate.npz", 0.0)), "opponent": "incumbent",
                "opponent_weights_path": str(checkpoint(directory, "champion.npz", 1.0)),
                "panel": make_panel("wide", 342, deck_pool="extended"), "confidence": 0.95,
            }
            extras: list[RecordingClient] = []

            def panel_replacing_the_candidate_file(client, candidate, opponent, panel, **options):
                extras.extend(RecordingClient() for _ in range(2))
                options["seat_loader"](extras[0])
                checkpoint(directory, "candidate.npz", 0.5)  # the file changes mid-panel
                options["seat_loader"](extras[1])
                return {"score": 0.5}

            real_read = campaign.read_checkpoint
            reads: list[str] = []

            def counting_read(path):
                reads.append(Path(path).name)
                return real_read(path)

            with (patch.dict(campaign._WORKER, {"client": client, "eval_workers": 2}, clear=True),
                  patch.object(campaign, "evaluate_panel", panel_replacing_the_candidate_file),
                  patch.object(campaign, "read_checkpoint", counting_read)):
                campaign._evaluate_chunk(task)
        self.assertEqual(sorted(reads), ["candidate.npz", "champion.npz"])
        # Both later bridges played the weights read before the panel started.
        self.assertTrue(all(not upload.any() for extra in extras for upload in extra.uploads[:1]))

    def test_a_single_bridge_needs_no_extra_seats(self):
        with tempfile.TemporaryDirectory() as directory:
            task = {
                "candidate_path": str(checkpoint(directory, "candidate.npz", 0.0)), "opponent": "greedy",
                "panel": make_panel("narrow", 18), "confidence": 0.95,
            }
            with (patch.dict(campaign._WORKER, {"client": RecordingClient()}, clear=True),
                  patch.object(campaign, "evaluate_panel", return_value={"score": 0.5}) as evaluate):
                result = campaign._evaluate_chunk(task)
            self.assertEqual(result, {"score": 0.5, "opponent": "greedy"})
            self.assertEqual(evaluate.call_args.args[1:3], ({"linear": "policy-1"}, "greedy"))
            self.assertIsNone(evaluate.call_args.kwargs["client_factory"])


if __name__ == "__main__":
    unittest.main()
