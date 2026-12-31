"""Versioned checkpoint/trajectory contracts; no engine processes or games."""

from __future__ import annotations

import contextlib
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

import campaign
from action_encoding import validate_action_encoding_version
from bridge_client import BridgeClient
from calibrate_policy import calibrate_checkpoint, extract_choice_states
from evaluation import checkpoint_metadata, load_checkpoint
from migrate_action_encoding import migrate_checkpoint
from test_campaign_handoff import InlinePool, UpdatingLearner
from test_campaign_learning import game, step


class RecordingClient:
    def __init__(self):
        self.uploads = []

    def load_policy(self, weights, obs_size, *, hidden, compress, action_encoding_version, ordinary_action_temperature=1.0):
        self.uploads.append({"weights": weights.copy(), "version": action_encoding_version})
        return f"policy-{len(self.uploads)}"

    def bulk_self_play(self, params):
        return {"outcomes": [{"r": [1, -1], "steps": 0, "trajectory": []} for _ in range(params["games"])]}


def save(path: Path, version=None):
    fields = {"weights": np.zeros((2, 2), dtype=np.float32), "obs_size": 2, "hidden": 0}
    if version is not None:
        fields["action_encoding_version"] = version
    np.savez_compressed(path, **fields)


class ActionEncodingTests(unittest.TestCase):
    def test_legacy_default_and_versioned_policy_identity(self):
        with tempfile.TemporaryDirectory() as directory:
            paths = [Path(directory) / f"v{version}.npz" for version in (0, 1, 2)]
            for path, version in zip(paths, (None, 1, 2), strict=True):
                save(path, version)
            legacy, explicit, semantic = map(checkpoint_metadata, paths)
            self.assertEqual(legacy["action_encoding_version"], 1)
            self.assertEqual(legacy["policy_sha256"], explicit["policy_sha256"])
            self.assertEqual(legacy["weights_sha256"], semantic["weights_sha256"])
            self.assertNotEqual(legacy["policy_sha256"], semantic["policy_sha256"])

    def test_malformed_or_unknown_versions_fail_before_upload(self):
        for version in (0, 3, -1, True, 2.0, 1.5, "2", [2], np.nan):
            with self.subTest(version=version), tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / "invalid.npz"
                save(path, version)
                client = RecordingClient()
                with self.assertRaisesRegex(ValueError, "action_encoding_version"):
                    load_checkpoint(client, path)
                self.assertEqual(client.uploads, [])
        self.assertEqual(validate_action_encoding_version(np.int64(2)), 2)

    def test_loader_campaign_cache_and_league_keep_semantics(self):
        client = RecordingClient()
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "weights.npz"
            save(path, 1)
            original_stat = path.stat()
            with patch.dict(campaign._WORKER, {"client": client, "league_path": str(path)}, clear=True):
                first = {}
                campaign._load_npz_policy(client, str(path), provenance=first)
                campaign._load_npz_policy(client, str(path))
                self.assertEqual(len(client.uploads), 1)
                save(path, 2)
                os.utime(path, ns=(original_stat.st_atime_ns, original_stat.st_mtime_ns))
                second = {}
                campaign._load_npz_policy(client, str(path), provenance=second)
                self.assertEqual([item["version"] for item in client.uploads], [1, 2])
                self.assertEqual(first["weights_sha256"], second["weights_sha256"])
                self.assertNotEqual(first["policy_sha256"], second["policy_sha256"])
                self.assertEqual(second["action_encoding_version"], 2)
                campaign._league_policy()
                self.assertEqual(len(client.uploads), 2)
            load_checkpoint(client, path)
            self.assertEqual(client.uploads[-1]["version"], 2)

    def test_bridge_protocol_uploads_explicit_version_and_rejects_invalid_values(self):
        client = BridgeClient()
        requests = []
        with patch.object(client, "call", side_effect=lambda request: requests.append(request) or {"policyId": "p"}):
            client.load_policy(np.zeros((2, 2), dtype=np.float32), 2)
            client.load_policy(np.zeros((2, 2), dtype=np.float32), 2, action_encoding_version=2)
            with self.assertRaises(ValueError):
                client.load_policy(np.zeros((2, 2), dtype=np.float32), 2, action_encoding_version=2.5)
        self.assertEqual([request["actionEncodingVersion"] for request in requests], [1, 2])

    def test_migration_preserves_fields_and_numeric_weights_without_overwriting(self):
        with tempfile.TemporaryDirectory() as directory:
            source, output = Path(directory) / "old.npz", Path(directory) / "new.npz"
            np.savez_compressed(source, weights=np.arange(4, dtype=np.float32).reshape(2, 2),
                                obs_size=2, hidden=0, note="preserve")
            before_bytes = source.read_bytes()
            report = migrate_checkpoint(source, output)
            self.assertTrue(report["numeric_weights_unchanged"] and report["action_semantics_changed"])
            self.assertEqual(source.read_bytes(), before_bytes)
            self.assertEqual(report["output_checkpoint"]["action_encoding_version"], 2)
            learner = campaign.Learner(str(output), seed=1, lr=0.01, obs_size=2)
            self.assertEqual(learner.action_encoding_version, 2)
            with np.load(source) as old, np.load(output) as new:
                for field in old.files:
                    np.testing.assert_array_equal(old[field], new[field])
            with self.assertRaises(FileExistsError):
                migrate_checkpoint(source, output)
            with self.assertRaisesRegex(ValueError, "already uses"):
                migrate_checkpoint(output, Path(directory) / "noop.npz")

    def test_learner_requires_its_own_label_version_but_allows_legacy_opponents(self):
        own, opponent = step(0, 0), step(1, 1)
        own["actionEncodingVersion"] = 2
        learner = campaign.Learner(None, seed=1, lr=0.01, obs_size=2)
        learner.action_encoding_version = 2
        audit = []
        stats = learner.learn_iteration([game("vs_league", [1, -1], [own, opponent])], audit=audit)
        self.assertEqual(stats["ignored_opponent_steps"], 1)
        self.assertEqual(audit[0]["action_encoding_version"], 2)
        before = learner.policy.weights.copy()
        with self.assertRaisesRegex(ValueError, "trajectory action encoding"):
            learner.learn_iteration([game("vs_league", [1, -1], [step(0, 0)])])
        np.testing.assert_array_equal(before, learner.policy.weights)

    def test_choice_diagnostics_reject_cross_version_labels(self):
        own, opponent = step(0, 0), step(1, 1)
        own["actionEncodingVersion"] = 2
        records = [game("vs_league", [1, -1], [own, opponent])]
        states, counts = extract_choice_states(records, obs_size=2, num_actions=2, action_encoding_version=2)
        self.assertEqual(len(states), 1)
        self.assertEqual(counts["opponent_actions_excluded"], 1)
        with self.assertRaisesRegex(ValueError, "trajectory action encoding"):
            extract_choice_states(records, obs_size=2, num_actions=2)

    def test_calibration_keeps_version_and_rejects_legacy_records_for_v2(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source, records, output = root / "source.npz", root / "records.json", root / "calibrated.npz"
            np.savez_compressed(source, weights=np.array([[10, 0], [0, 0]], dtype=np.float32),
                                obs_size=2, action_encoding_version=2)
            own = step(0, 0)
            records.write_text(json.dumps([game("vs_league", [1, -1], [own])]))
            with self.assertRaisesRegex(ValueError, "trajectory action encoding"):
                calibrate_checkpoint(source, records, output, target_entropy=0.5)
            self.assertFalse(output.exists())
            own["actionEncodingVersion"] = 2
            records.write_text(json.dumps([game("vs_league", [1, -1], [own])]))
            calibrate_checkpoint(source, records, output, target_entropy=0.5)
            self.assertEqual(checkpoint_metadata(output)["action_encoding_version"], 2)

    def test_campaign_persists_version_and_evaluates_same_weights_with_new_semantics(self):
        class VersionedLearner(UpdatingLearner):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, **kwargs)
                self.action_encoding_version = 2

        def evaluate(task):
            return {"opponent": task["opponent"], "games": 18, "valid_games": 18,
                    "wins": 9, "draws": 0, "score": 0.5, "invalid_games": 0,
                    "paired_samples": 9, "score_interval": [0.1, 0.9],
                    "confidence": task["confidence"], "panel_id": task["panel"]["panel_id"]}

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            champion, initializer, run = root / "v1.npz", root / "v2.npz", root / "run"
            save(champion, 1)
            save(initializer, 2)
            argv = ["campaign.py", "--iterations", "2", "--workers", "1", "--games-per-iteration", "2",
                    "--obs-size", "2", "--self-fraction", "1", "--greedy-fraction", "0", "--oracle-fraction", "0",
                    "--eval-games", "18", "--run-dir", str(run), "--init-weights", str(initializer),
                    "--champion-weights", str(champion)]
            client = RecordingClient()
            with (patch("sys.argv", argv), patch.object(campaign, "Learner", VersionedLearner),
                  patch.object(campaign.multiprocessing, "Pool", InlinePool),
                  patch.object(campaign, "_evaluate_chunk", side_effect=evaluate),
                  patch.object(campaign, "source_metadata", return_value={"source_sha256": "test"}),
                  patch.dict(campaign._WORKER, {"client": client, "max_steps": 500}, clear=True),
                  contextlib.redirect_stdout(io.StringIO())):
                campaign.main()
            initial_control = json.loads((run / "evaluations/student-initial.json").read_text())
            self.assertEqual(initial_control["artifact"]["weights_sha256"], initial_control["incumbent_artifact"]["weights_sha256"])
            self.assertNotEqual(initial_control["artifact"]["policy_sha256"], initial_control["incumbent_artifact"]["policy_sha256"])
            for checkpoint in sorted((run / "checkpoints").glob("iter-*.npz")):
                self.assertEqual(checkpoint_metadata(checkpoint)["action_encoding_version"], 2)
            self.assertEqual([upload["version"] for upload in client.uploads], [2, 2])


if __name__ == "__main__":
    unittest.main()
