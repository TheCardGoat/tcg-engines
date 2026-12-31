"""Calibration regression checks with small networks and no game engine."""

import base64
import gzip
import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

from calibrate_policy import (
    calibrate_checkpoint, distribution_metrics, extract_choice_states, find_temperature,
    policy_logits, probabilities, scale_output_weights,
)
from evaluation import checkpoint_metadata
from train_reinforce import MLPPolicy


def step(seat=0, legal=None, observation=(255, 0)):
    return {"p": seat, "l": [0, 1, 2] if legal is None else legal,
            "o": base64.b64encode(bytes(observation)).decode()}


def record(kind="self", trajectory=None):
    return {"kind": kind, "trajectory": [step()] if trajectory is None else trajectory}


class CalibrationTests(unittest.TestCase):
    def test_rescaling_preserves_rank_and_matches_temperature_probabilities(self):
        states = [(np.array([1, 0.5], dtype=np.float32), np.array([0, 1, 2]))]
        for hidden in (0, 2):
            with self.subTest(hidden=hidden):
                output = np.array([[20, 4], [3, 2], [-2, 1]], dtype=np.float32)
                weights = output if not hidden else np.concatenate([np.eye(2, dtype=np.float32).ravel(), output.ravel()])
                original = weights.copy()
                logits = policy_logits(weights, 2, hidden, states)
                calibrated = scale_output_weights(weights, 2, hidden, 10)
                new_logits = policy_logits(calibrated, 2, hidden, states)
                np.testing.assert_array_equal(np.argsort(logits[0]), np.argsort(new_logits[0]))
                np.testing.assert_allclose(probabilities(new_logits)[0], probabilities(logits, 10)[0], atol=1e-7)
                np.testing.assert_array_equal(weights, original)
                if hidden:
                    np.testing.assert_array_equal(calibrated[:4], original[:4])
                    policy = MLPPolicy(obs_size=2, num_actions=3, hidden=2, seed=1, lr=0.1)
                    policy.weights[...] = calibrated
                    np.testing.assert_allclose(policy.probs(states[0][0], states[0][1]), probabilities(new_logits)[0])

    def test_binary_search_reaches_target_at_smallest_temperature(self):
        logits = [np.array([50.0, 0.0]), np.array([10.0, 0.0, -10.0])]
        temperature = find_temperature(logits, 0.3, 1000)
        self.assertGreater(temperature, 1)
        self.assertGreaterEqual(distribution_metrics(probabilities(logits, temperature))["mean_normalized_entropy"], 0.3 - 1e-12)
        self.assertLess(distribution_metrics(probabilities(logits, temperature * 0.999))["mean_normalized_entropy"], 0.3)

    def test_already_calibrated_policy_is_unchanged(self):
        logits = [np.array([0.0, 0.0])]
        self.assertEqual(find_temperature(logits, 0.1, 1000), 1.0)
        weights = np.array([[1, 2], [1, 2]], dtype=np.float32)
        np.testing.assert_array_equal(scale_output_weights(weights, 2, 0, 1), weights)

    def test_excludes_opponents_and_forced_actions_and_samples_deterministically(self):
        records = [record("vs_random", [step(1), step(0, [0]), step(0), step(0, observation=(0, 255))]),
                   record("as_league", [step(0), step(1)]), record("self", [step(0), step(1)])]
        states, counts = extract_choice_states(records, obs_size=2, num_actions=3, max_states=3)
        self.assertEqual(counts, {"games": 3, "learner_actions": 6, "forced_actions": 1,
                                 "opponent_actions_excluded": 2, "choice_states": 5, "sampled_states": 3})
        again, _ = extract_choice_states(records, obs_size=2, num_actions=3, max_states=3)
        for first, second in zip(states, again, strict=True):
            np.testing.assert_array_equal(first[0], second[0])
            np.testing.assert_array_equal(first[1], second[1])

    def test_rejects_invalid_targets_and_unreachable_entropy(self):
        for target, maximum in ((0, 100), (1, 100), (float("nan"), 100), (0.1, 0.5), (0.1, float("inf"))):
            with self.subTest(target=target, maximum=maximum), self.assertRaises(ValueError):
                find_temperature([np.array([100.0, 0.0])], target, maximum)
        with self.assertRaisesRegex(ValueError, "cannot be reached"):
            find_temperature([np.array([1e6, 0.0])], 0.5, 10)

    def test_rejects_missing_choices_and_bad_trajectory_shapes(self):
        cases = [[], [record(trajectory=[step(0, [0])])], [record("unknown")],
                 [record(trajectory=[step(0, [])])], [record(trajectory=[step(0, [0, 0])])],
                 [record(trajectory=[step(0, [0, 3])])], [record(trajectory=[step(observation=(255,))])]]
        for records in cases:
            with self.subTest(records=records), self.assertRaises(ValueError):
                extract_choice_states(records, obs_size=2, num_actions=3)
        with self.assertRaises(ValueError):
            extract_choice_states([record()], obs_size=2, num_actions=3, max_states=0)

    def test_saved_checkpoint_and_report_match_and_inputs_are_unchanged(self):
        for hidden, compressed in ((0, False), (2, True)):
            with self.subTest(hidden=hidden), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                source, output = root / "source.npz", root / "student.npz"
                data = root / ("records.json.gz" if compressed else "records.json")
                output_weights = np.array([[30, 20], [1, 2], [-3, -1]], dtype=np.float32)
                weights = output_weights if not hidden else np.concatenate([np.eye(2, dtype=np.float32).ravel(), output_weights.ravel()])
                np.savez_compressed(source, weights=weights, obs_size=2, hidden=hidden, note="preserve")
                raw = json.dumps([record(), record(trajectory=[step(observation=(0, 255))])]).encode()
                data.write_bytes(gzip.compress(raw) if compressed else raw)
                original = source.read_bytes()
                report = calibrate_checkpoint(source, data, output, target_entropy=0.2)
                self.assertEqual(source.read_bytes(), original)
                self.assertEqual(report["output_checkpoint"], checkpoint_metadata(output))
                self.assertEqual(report["argmax_changes"], 0)
                self.assertFalse(report["heldout_data_used"])
                self.assertGreaterEqual(report["after"]["mean_normalized_entropy"], 0.2 - 1e-6)
                self.assertEqual(json.loads(output.with_suffix(".calibration.json").read_text()), report)
                with np.load(output) as saved:
                    self.assertEqual(saved["note"].item(), "preserve")
                    self.assertEqual(saved["weights"].shape, weights.shape)
                with self.assertRaises(FileExistsError):
                    calibrate_checkpoint(source, data, output)
                with self.assertRaises(ValueError):
                    calibrate_checkpoint(source, data, source)

    def test_infeasible_calibration_does_not_create_an_output(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source, data, output = root / "source.npz", root / "records.json", root / "student.npz"
            np.savez_compressed(source, weights=np.array([[1e6, 0], [0, 0]], dtype=np.float32), obs_size=2)
            data.write_text(json.dumps([record(trajectory=[step(0, [0, 1])])]))
            with self.assertRaises(ValueError):
                calibrate_checkpoint(source, data, output, max_temperature=10)
            self.assertFalse(output.exists())
            self.assertFalse(output.with_suffix(".calibration.json").exists())


if __name__ == "__main__":
    unittest.main()
