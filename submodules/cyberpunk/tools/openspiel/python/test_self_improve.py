"""Outer selection and resume checks without training or an engine process."""

from __future__ import annotations

import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

import self_improve
from evaluation import checkpoint_metadata, make_panel


def checkpoint(path: Path, value: float) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as output:
        np.savez_compressed(output, weights=np.full((2, 1), value, dtype=np.float32), obs_size=1, hidden=0)
    return path


class FakeClient:
    def __init__(self):
        self.uploaded = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def ping(self):
        return "test"

    def info(self):
        return {"observationShape": [1], "actionSpaceSize": 2}

    def load_policy(self, weights, *args, **kwargs):
        self.uploaded.append(weights.copy())
        return str(len(self.uploaded))


class SelfImproveTests(unittest.TestCase):
    def test_bootstrap_uses_canonical_champion_and_resume_does_not_reset_it(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            run = root / "run"
            run.mkdir()
            canonical = checkpoint(root / "canonical.npz", 1)
            alternate = checkpoint(root / "alternate.npz", 2)
            with patch.object(self_improve, "DEFAULT_CHAMPION", canonical):
                state = self_improve.initialize_champion(run, None, {"panel_id": "fixed"})
            self.assertEqual(state["artifact"]["file_sha256"], checkpoint_metadata(canonical)["file_sha256"])
            state["completed_cycle"] = 2
            self_improve.write_json(run / "champion.json", state)
            resumed = self_improve.initialize_champion(run, str(alternate), {"panel_id": "fixed"})
            self.assertEqual(resumed["completed_cycle"], 2)
            self.assertEqual(resumed["artifact"]["file_sha256"], checkpoint_metadata(canonical)["file_sha256"])
            with self.assertRaisesRegex(ValueError, "same cycle limit"):
                self_improve.initialize_champion(run, None, {"panel_id": "different"})

    def test_missing_canonical_does_not_fall_back_to_arbitrary_run(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            checkpoint(root / "runs/campaign-999/checkpoints/best.npz", 99)
            with patch.object(self_improve, "DEFAULT_CHAMPION", root / "missing.npz"):
                with self.assertRaisesRegex(FileNotFoundError, "supply --init-weights"):
                    self_improve.initialize_champion(root, None, {})

    def test_resume_rejects_a_changed_champion(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            initial = checkpoint(root / "initial.npz", 1)
            self_improve.initialize_champion(root, str(initial), {})
            checkpoint(root / "champion.npz", 2)
            with self.assertRaisesRegex(ValueError, "saved evaluation manifest"):
                self_improve.initialize_champion(root, None, {})

    def test_candidate_selection_uses_fresh_evaluations_not_training_scores(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            incumbent = checkpoint(root / "incumbent.npz", 0)
            distill = checkpoint(root / "distill/best.npz", 1)
            campaign = checkpoint(root / "campaign/checkpoints/best.npz", 2)
            # Deliberately contradictory/stale training scores must be ignored.
            (distill.parent / "distill_log.jsonl").write_text('{"composite": 1}\n')
            (campaign.parent.parent / "campaign_log.jsonl").write_text('{"composite": 0}\n')
            panel = make_panel("fixed", 18)
            seen_panels = []

            def evaluate(client, candidate_seat, incumbent_seat, actual_panel, *, confidence):
                seen_panels.append(actual_panel)
                is_campaign = float(client.uploaded[0][0, 0]) == 2
                self.assertEqual(float(client.uploaded[1][0, 0]), 0)
                return {
                    "score": 0.8 if is_campaign else 0.45,
                    "score_interval": [0.6, 1] if is_campaign else [0.2, 0.7],
                    "games": 18, "valid_games": 18, "invalid_games": 0, "paired_samples": 9,
                    "confidence": confidence, "panel_id": actual_panel["panel_id"],
                }

            with patch.object(self_improve, "BridgeClient", FakeClient), patch.object(self_improve, "evaluate_panel", side_effect=evaluate):
                evaluations = self_improve.evaluate_candidates(
                    [{"source": "distill", "path": str(distill)}, {"source": "campaign", "path": str(campaign)}],
                    incumbent, panel, root, confidence=0.99, min_improvement=0,
                )
            selected = self_improve.choose_candidate(evaluations)
            self.assertEqual(selected["source"], "campaign")
            self.assertEqual(seen_panels, [panel, panel])
            self.assertEqual(selected["artifact"]["file_sha256"], checkpoint_metadata(campaign)["file_sha256"])
            self.assertEqual(selected["incumbent"]["file_sha256"], checkpoint_metadata(incumbent)["file_sha256"])
            saved = json.loads((root / "selection-campaign.json").read_text())
            self.assertEqual(saved, selected)

    def test_failed_or_changed_candidate_preserves_incumbent(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            incumbent = checkpoint(root / "champion.npz", 0)
            candidate = checkpoint(root / "candidate.npz", 1)
            original_hash = checkpoint_metadata(incumbent)["file_sha256"]
            evaluation = {"path": str(candidate), "artifact": checkpoint_metadata(candidate), "decision": {"promote": False}}
            with self.assertRaisesRegex(ValueError, "did not pass"):
                self_improve.promote_candidate(evaluation, incumbent)
            evaluation["decision"]["promote"] = True
            checkpoint(candidate, 2)
            with self.assertRaisesRegex(ValueError, "changed after evaluation"):
                self_improve.promote_candidate(evaluation, incumbent)
            self.assertEqual(checkpoint_metadata(incumbent)["file_sha256"], original_hash)

    def test_promotion_copies_the_evaluated_artifact(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            incumbent = checkpoint(root / "champion.npz", 0)
            candidate = checkpoint(root / "candidate.npz", 1)
            evaluated = checkpoint_metadata(candidate)
            actual = self_improve.promote_candidate(
                {"path": str(candidate), "artifact": evaluated, "decision": {"promote": True}},
                incumbent,
            )
            self.assertEqual(actual["file_sha256"], evaluated["file_sha256"])
            self.assertEqual(actual["weights_sha256"], evaluated["weights_sha256"])
            self.assertEqual(actual["path"], str(incumbent.resolve()))

    def test_evaluation_failure_is_recorded_and_cannot_promote(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            incumbent = checkpoint(root / "champion.npz", 0)
            candidate = checkpoint(root / "candidate.npz", 1)
            original_hash = checkpoint_metadata(incumbent)["file_sha256"]
            with (
                patch.object(self_improve, "BridgeClient", FakeClient),
                patch.object(self_improve, "evaluate_panel", side_effect=RuntimeError("bridge failed")),
            ):
                evaluated = self_improve.evaluate_candidates(
                    [{"source": "campaign", "path": str(candidate)}], incumbent,
                    make_panel("failed", 18), root, confidence=0.95, min_improvement=0,
                )
            self.assertIsNone(self_improve.choose_candidate(evaluated))
            self.assertIn("bridge failed", evaluated[0]["decision"]["reason"])
            self.assertEqual(checkpoint_metadata(incumbent)["file_sha256"], original_hash)

    def test_cycles_use_distinct_seeds_and_resume_skips_completed_cycles(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            initial = checkpoint(root / "initial.npz", 0)
            run = root / "run"
            commands = []

            def train(command, log_path):
                commands.append(command)
                if command[0] == "distill_expert.py":
                    target = Path(command[command.index("--out") + 1]) / "best.npz"
                else:
                    target = Path(command[command.index("--run-dir") + 1]) / "checkpoints/candidate.npz"
                checkpoint(target, 1)
                return 0

            argv = ["self_improve.py", "--cycles", "2", "--seed", "40", "--run-dir", str(run), "--init-weights", str(initial), "--eval-games", "18"]
            with (
                patch("sys.argv", argv),
                patch.object(self_improve, "run_step", side_effect=train),
                patch.object(self_improve, "evaluate_candidates", return_value=[]),
                patch.object(self_improve, "source_metadata", return_value={"source_sha256": "test"}),
                contextlib.redirect_stdout(io.StringIO()),
            ):
                self_improve.main()
                self_improve.main()
            self.assertEqual(len(commands), 4)
            seeds = [command[command.index("--seed") + 1] for command in commands]
            self.assertEqual(seeds, ["40:cycle:1:distill", "41", "40:cycle:2:distill", "42"])
            state = json.loads((run / "champion.json").read_text())
            self.assertEqual(state["completed_cycle"], 2)
            self.assertEqual(state["cycle"], 0)
            self.assertAlmostEqual(state["selection_settings"]["comparison_confidence"], 0.9875)
            self.assertEqual(state["artifact"]["file_sha256"], checkpoint_metadata(initial)["file_sha256"])
            self.assertEqual(len((run / "self_improve_log.jsonl").read_text().splitlines()), 2)

    def test_partial_cycle_attempt_is_preserved(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            first = self_improve.new_cycle_directory(root, 1)
            (first / "evidence.txt").write_text("preserve")
            second = self_improve.new_cycle_directory(root, 1)
            self.assertNotEqual(first, second)
            self.assertEqual((first / "evidence.txt").read_text(), "preserve")

    def test_source_drift_blocks_promotion(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            initial = checkpoint(root / "initial.npz", 0)
            run = root / "run"
            argv = ["self_improve.py", "--cycles", "1", "--skip-distill", "--run-dir", str(run),
                    "--init-weights", str(initial), "--eval-games", "18"]
            with (
                patch("sys.argv", argv),
                patch.object(self_improve, "run_step", return_value=0),
                patch.object(self_improve, "evaluate_candidates", return_value=[{
                    "decision": {"promote": True}, "evaluation": {"score": 0.9},
                }]),
                patch.object(self_improve, "source_metadata", side_effect=[
                    {"source_sha256": "before"}, {"source_sha256": "after"},
                ]),
                patch.object(self_improve, "promote_candidate") as promote,
                contextlib.redirect_stdout(io.StringIO()),
            ):
                with self.assertRaisesRegex(RuntimeError, "source changed"):
                    self_improve.main()
                promote.assert_not_called()
            self.assertEqual(checkpoint_metadata(run / "champion.npz")["file_sha256"], checkpoint_metadata(initial)["file_sha256"])
            error = json.loads((run / "cycle-001/selection-error.json").read_text())
            self.assertEqual(error["reason"], "source_changed_during_run")


if __name__ == "__main__":
    unittest.main()
