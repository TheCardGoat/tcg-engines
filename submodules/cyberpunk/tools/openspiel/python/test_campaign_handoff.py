"""Campaign checkpoint handoff checks; no engine or training processes."""

from __future__ import annotations

import contextlib
import hashlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

import campaign
from evaluation import checkpoint_metadata


class RecordingClient:
    def __init__(self) -> None:
        self.uploads: list[np.ndarray] = []

    def load_policy(self, weights, obs_size, *, hidden, compress, action_encoding_version=1, ordinary_action_temperature=1.0):
        self.uploads.append(weights.copy())
        return f"policy-{len(self.uploads)}"

    def bulk_self_play(self, params):
        return {
            "outcomes": [
                {"r": [1, -1], "steps": 2, "trajectory": []}
                for _ in range(params["games"])
            ]
        }


class UpdatingLearner:
    """Make the iteration's weight change explicit without a neural update."""

    def __init__(self, *args, **kwargs):
        self.policy = self
        self.weights = np.zeros((2, 2), dtype=np.float32)
        self.obs_size = 2
        self.hidden = 0
        self.action_encoding_version = 1
        self.ordinary_action_temperature = 1.0
        self.mulligan_temperature = 1.0
        self.refused_updates = 0

    def learn_iteration(self, records, *, audit=None):
        self.weights += 0.25
        return {}


class InlinePool:
    """Exercise the real worker function without spawning a process."""

    def __init__(self, **kwargs):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def map(self, function, tasks):
        return [function(task) for task in tasks]


class CampaignHandoffTests(unittest.TestCase):
    def test_source_guard_ignores_head_only_drift_but_rejects_content_drift(self):
        # Cover rollout checks, evaluation checks, and the final completion
        # check. Each metadata read has a new HEAD, as with unrelated commits.
        for drift_at in (None, 2, 3, 4):
            with self.subTest(content_drift_at=drift_at), tempfile.TemporaryDirectory() as directory:
                client = RecordingClient()
                calls = []

                def source():
                    calls.append(1)
                    return {
                        "source_sha256": "changed" if drift_at and len(calls) >= drift_at else "stable",
                        "git_head": f"commit-{len(calls)}",
                    }

                def evaluate(task):
                    return {
                        "opponent": task["opponent"], "games": 18, "valid_games": 18,
                        "wins": 9, "draws": 0, "score": 0.5, "invalid_games": 0,
                        "paired_samples": 9, "score_interval": [0.1, 0.9],
                        "confidence": task["confidence"], "panel_id": task["panel"]["panel_id"],
                    }

                argv = [
                    "campaign.py", "--iterations", "2", "--workers", "1",
                    "--games-per-iteration", "2", "--obs-size", "2",
                    "--self-fraction", "1", "--greedy-fraction", "0", "--oracle-fraction", "0",
                    "--eval-games", "18", "--eval-every", "2", "--run-dir", directory,
                ]
                with (
                    patch("sys.argv", argv),
                    patch.object(campaign, "Learner", UpdatingLearner),
                    patch.object(campaign.multiprocessing, "Pool", InlinePool),
                    patch.object(campaign, "_evaluate_chunk", side_effect=evaluate),
                    patch.object(campaign, "source_metadata", side_effect=source),
                    patch.dict(campaign._WORKER, {"client": client, "max_steps": 500}, clear=True),
                    contextlib.redirect_stdout(io.StringIO()),
                ):
                    if drift_at:
                        with self.assertRaisesRegex(RuntimeError, "source changed|evaluation inputs changed"):
                            campaign.main()
                    else:
                        campaign.main()
                run = Path(directory)
                best = json.loads((run / "best.json").read_text())
                self.assertEqual(best["iteration"], 0)
                if drift_at is None:
                    completion = json.loads((run / "completion.json").read_text())
                    self.assertTrue(completion["completed"] and completion["source_unchanged"])
                    self.assertEqual(completion["final_git_head"], "commit-4")
                    self.assertEqual(len((run / "campaign_log.jsonl").read_text().splitlines()), 2)
                elif drift_at == 4:
                    self.assertFalse(json.loads((run / "completion.json").read_text())["source_unchanged"])
                else:
                    self.assertFalse((run / "completion.json").exists())

    def test_fresh_updates_have_separate_evaluation_cadence_and_original_champion(self):
        client = RecordingClient()
        evaluated = []

        def evaluate(task):
            evaluated.append(task)
            return {
                "opponent": task["opponent"], "games": 18, "valid_games": 18,
                "wins": 9, "draws": 0, "score": 0.5, "invalid_games": 0,
                "paired_samples": 9, "score_interval": [0.1, 0.9],
                "confidence": task["confidence"], "panel_id": task["panel"]["panel_id"],
            }

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            champion = root / "original.npz"
            np.savez_compressed(champion, weights=np.ones((2, 2), dtype=np.float32), obs_size=2, hidden=0)
            original_bytes = champion.read_bytes()
            run = root / "run"
            argv = [
                "campaign.py", "--iterations", "5", "--workers", "2",
                "--games-per-iteration", "2", "--batch", "1", "--obs-size", "2",
                "--self-fraction", "1", "--greedy-fraction", "0", "--oracle-fraction", "0",
                "--eval-games", "18", "--eval-every", "2", "--champion-weights", str(champion),
                "--run-dir", str(run),
            ]
            with (
                patch("sys.argv", argv),
                patch.object(campaign, "Learner", UpdatingLearner),
                patch.object(campaign.multiprocessing, "Pool", InlinePool),
                patch.object(campaign, "_evaluate_chunk", side_effect=evaluate),
                patch.object(campaign, "source_metadata", return_value={"source_sha256": "test"}),
                patch.dict(campaign._WORKER, {"client": client, "max_steps": 500}, clear=True),
                contextlib.redirect_stdout(io.StringIO()),
            ):
                campaign.main()
            logs = [json.loads(line) for line in (run / "campaign_log.jsonl").read_text().splitlines()]
            self.assertEqual(len(logs), 5)
            self.assertEqual([entry["iteration"] for entry in logs if entry["evaluation_path"]], [2, 4, 5])
            self.assertEqual([entry["best_iteration"] for entry in logs], [0] * 5)
            self.assertEqual((run / "checkpoints/best.npz").read_bytes(), original_bytes)
            self.assertEqual(champion.read_bytes(), original_bytes)
            initial = json.loads((run / "evaluations/student-initial.json").read_text())
            self.assertNotEqual(initial["artifact"]["weights_sha256"], initial["incumbent_artifact"]["weights_sha256"])
            self.assertTrue(all(abs(task["confidence"] - (1 - 0.05 / 3)) < 1e-12 for task in evaluated))
            self.assertEqual(len(client.uploads), 5)
            for index, weights in enumerate(client.uploads):
                np.testing.assert_array_equal(weights, np.full((2, 2), index * 0.25, dtype=np.float32))

    def test_worker_reports_the_weights_it_uploads(self):
        client = RecordingClient()
        with tempfile.TemporaryDirectory() as directory:
            checkpoint = Path(directory) / "policy.npz"
            weights = np.array([[1, 2], [3, 4]], dtype=np.float32)
            np.savez_compressed(checkpoint, weights=weights, obs_size=2, hidden=0)
            provenance = {}
            policy_id = campaign._load_npz_policy(client, str(checkpoint), provenance=provenance)

        np.testing.assert_array_equal(client.uploads[0], weights)
        self.assertEqual(provenance["checkpoint"], str(checkpoint.resolve()))
        self.assertEqual(provenance["weights_sha256"], hashlib.sha256(weights.tobytes()).hexdigest())
        self.assertEqual(provenance["policy_id"], policy_id)
        self.assertEqual(provenance["obs_size"], 2)
        self.assertGreater(provenance["worker_pid"], 0)

    def test_next_iteration_uses_latest_model_even_when_it_is_not_promoted(self):
        client = RecordingClient()
        panels_by_opponent = {}

        def evaluate(task):
            # Only iteration 1 is promoted. Generation must still advance
            # through iterations 2 and 3, independently of the best model.
            iteration = int(Path(task["candidate_path"]).stem.split("-")[1])
            name = task["opponent"]
            panels_by_opponent.setdefault(name, set()).add(task["panel"]["panel_id"])
            score = 0.5 if iteration == 0 else 0.9 if iteration == 1 else 0.2
            return {
                "opponent": name,
                "games": 18,
                "valid_games": 18,
                "wins": 9,
                "draws": 0,
                "score": score,
                "invalid_games": 0,
                "paired_samples": 9,
                "score_interval": [score - 0.1, min(1, score + 0.1)],
                "confidence": task["confidence"],
                "panel_id": task["panel"]["panel_id"],
            }

        with tempfile.TemporaryDirectory() as directory:
            argv = [
                "campaign.py", "--iterations", "3", "--workers", "2",
                "--games-per-iteration", "2", "--batch", "1", "--obs-size", "2",
                "--self-fraction", "1", "--greedy-fraction", "0",
                "--oracle-fraction", "0", "--eval-games", "18", "--run-dir", directory,
            ]
            with (
                patch("sys.argv", argv),
                patch.object(campaign, "Learner", UpdatingLearner),
                patch.object(campaign.multiprocessing, "Pool", InlinePool),
                patch.object(campaign, "_evaluate_chunk", side_effect=evaluate),
                patch.object(campaign, "source_metadata", return_value={"source_sha256": "test"}),
                patch.dict(campaign._WORKER, {"client": client, "max_steps": 250}, clear=True),
                contextlib.redirect_stdout(io.StringIO()),
            ):
                campaign.main()

            entries = [json.loads(line) for line in (Path(directory) / "campaign_log.jsonl").read_text().splitlines()]
            self.assertEqual([entry["best_iteration"] for entry in entries], [1, 1, 1])
            self.assertEqual(len(client.uploads), 3)
            self.assertTrue(all(len(ids) == 1 for ids in panels_by_opponent.values()))
            for iteration, entry in enumerate(entries):
                checkpoint = Path(directory) / "checkpoints" / f"iter-{iteration:06d}.npz"
                with np.load(checkpoint) as saved:
                    expected = saved["weights"]
                expected_hash = hashlib.sha256(expected.tobytes()).hexdigest()
                for worker_index, provenance in enumerate(entry["generation_policies"]):
                    self.assertEqual(provenance["checkpoint"], str(checkpoint.resolve()))
                    self.assertEqual(provenance["weights_sha256"], expected_hash)
                    np.testing.assert_array_equal(client.uploads[iteration], expected)
                np.testing.assert_array_equal(expected, np.full((2, 2), iteration * 0.25, dtype=np.float32))
            best = json.loads((Path(directory) / "best.json").read_text())
            self.assertEqual(best["iteration"], 1)
            self.assertEqual(best["artifact"]["path"], best["path"])
            manifest = json.loads((Path(directory) / "manifest.json").read_text())
            self.assertEqual(manifest["reserved_holdout_panel"]["purpose"], "holdout")
            self.assertTrue(all(panel["purpose"] == "selection" for panel in manifest["selection_panels"].values()))

    def test_resume_preserves_calibrated_mulligan_identity_and_descriptors(self):
        # The research run's open gap: initializing training from a calibrated
        # checkpoint must keep its mulligan temperature in every saved
        # checkpoint, every generated-game seat descriptor, and the policy the
        # learner trains, so the played policy identity survives the resume.
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            init = root / "init.npz"
            np.savez_compressed(init, weights=np.zeros((3, 82), dtype=np.float32), obs_size=82,
                                hidden=0, action_encoding_version=2,
                                ordinary_action_temperature=5.0, mulligan_temperature=12.5)
            expected = checkpoint_metadata(init)
            learner = campaign.Learner(str(init), seed=1, lr=0.01, obs_size=82)
            self.assertEqual(learner.mulligan_temperature, 12.5)
            self.assertEqual(learner.policy.mulligan_temperature, 12.5)
            saved = root / "iter-000000.npz"
            campaign.save_checkpoint(saved, learner)
            resumed = checkpoint_metadata(saved)
            self.assertEqual(resumed["mulligan_temperature"], 12.5)
            self.assertEqual(resumed["policy_sha256"], expected["policy_sha256"])
            client = RecordingClient()
            descriptor = campaign._seat_descriptor(client, str(init))
            self.assertEqual(descriptor, {"linear": "policy-1", "mulliganTemperature": 12.5})
            self.assertEqual(
                campaign._seat_descriptor(client, str(saved))["mulliganTemperature"], 12.5)
            plain = root / "plain.npz"
            campaign.save_checkpoint(plain, campaign.Learner(None, seed=1, lr=0.01, obs_size=82))
            self.assertEqual(checkpoint_metadata(plain)["mulligan_temperature"], 1.0)
            self.assertEqual(campaign._seat_descriptor(client, str(plain)), {"linear": "policy-3"})
            bad = root / "bad.npz"
            np.savez_compressed(bad, weights=np.zeros((3, 82), dtype=np.float32), obs_size=82,
                                hidden=0, action_encoding_version=2, mulligan_temperature=0.5)
            with self.assertRaises(ValueError):
                campaign.Learner(str(bad), seed=1, lr=0.01, obs_size=82)


if __name__ == "__main__":
    unittest.main()
