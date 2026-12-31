"""Temperature conditioning changes training coordinates, never inference."""

import base64
import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

import campaign
from policy_optimizer import output_row_preconditioner
from policy_update import bounded_reinforce_update
from test_campaign_handoff import InlinePool, UpdatingLearner
from test_policy_temperature import observation
from train_reinforce import LinearSoftmaxPolicy, MLPPolicy


def policies(kind, *, temperature=5.0, obs_size=82, lr=.02):
    pair = []
    for enabled in (False, True):
        if kind == "linear":
            policy = LinearSoftmaxPolicy(obs_size, 5, 1, lr=lr,
                                         ordinary_action_temperature=temperature,
                                         temperature_preconditioning=enabled)
            policy.weights[:] = .01
        else:
            policy = MLPPolicy(obs_size, 5, 2, 1, lr,
                               ordinary_action_temperature=temperature,
                               temperature_preconditioning=enabled)
            policy.w1[:] = .1
            policy.w2[:] = [[.3, .1], [-.1, .2], [.1, -.1], [.2, .1], [0, 0]]
        pair.append(policy)
    return pair


class TemperaturePreconditioningTests(unittest.TestCase):
    def test_all_occurrences_define_minimum_temperature_including_forced_actions(self):
        states = [(observation(), np.array([0, 1, 2]), 0),
                  (observation(choice=True), np.array([2, 3]), 3),
                  (observation(choice=True), np.array([1]), 1)]
        scales, stats = output_row_preconditioner(states, 5, 5.0, True)
        np.testing.assert_array_equal(scales, [25, 1, 1, 1, 1])
        self.assertEqual(stats["ordinary_only_rows"], 1)
        self.assertEqual(stats["shared_rows"], 2)
        self.assertEqual(stats["other_only_rows"], 1)
        self.assertEqual(stats["legal_rows"], 4)
        self.assertEqual(stats["scaled_rows"], 1)
        for kind in ("linear", "mlp"):
            for advantage in (.7, np.array([1, -.6, 1], np.float32)):
                with self.subTest(kind=kind, advantage=advantage):
                    raw, conditioned = policies(kind)
                    original = raw.weights.copy()
                    for obs, legal, _ in states:
                        np.testing.assert_array_equal(raw.probs(obs, legal), conditioned.probs(obs, legal))
                        np.testing.assert_array_equal(raw.log_probs(obs, legal), conditioned.log_probs(obs, legal))
                    raw.reinforce_update(states, advantage)
                    conditioned.reinforce_update(states, advantage)
                    raw_delta = raw.weights - original
                    conditioned_delta = conditioned.weights - original
                    if kind == "mlp":
                        np.testing.assert_array_equal(raw.w1, conditioned.w1)
                        raw_delta = raw_delta[164:].reshape(5, 2)
                        conditioned_delta = conditioned_delta[164:].reshape(5, 2)
                    np.testing.assert_allclose(conditioned_delta, raw_delta * scales[:, None],
                                               rtol=2e-3, atol=4e-7)
                    self.assertGreater(float(np.sum(raw_delta * conditioned_delta)), 0)
                    self.assertEqual(conditioned.last_preconditioning["shared_rows"], 2)

    def test_clip_is_applied_to_preconditioned_output_proposal(self):
        for kind in ("linear", "mlp"):
            with self.subTest(kind=kind):
                _, policy = policies(kind, temperature=10, lr=1)
                obs = observation()
                if kind == "linear":
                    policy.weights.fill(0)
                else:
                    policy.w1.fill(0)
                    policy.w1[0, 0] = 1
                    policy.w2.fill(0)
                policy.reinforce_update([(obs, np.array([0, 1]), 0)], 1, clip=.1)
                output = policy.weights if kind == "linear" else policy.w2
                self.assertAlmostEqual(float(output[0, 0]), .1)
                self.assertAlmostEqual(float(output[1, 0]), -.1)
                self.assertAlmostEqual(policy.last_preconditioning["raw_output_gradient_max"], .05)
                self.assertAlmostEqual(policy.last_preconditioning["preconditioned_output_gradient_max"], 5)
                self.assertGreater(policy.last_preconditioning["clipped_output_parameters"], 0)

    def test_t1_is_bitwise_unchanged_with_enabled_flag_and_short_observations(self):
        states = [(np.array([1, .5], np.float32), np.array([0, 1]), 0),
                  (np.array([.2, 1], np.float32), np.array([1, 2, 3]), 2)]
        for kind in ("linear", "mlp"):
            raw, conditioned = policies(kind, temperature=1, obs_size=2)
            raw.reinforce_update(states, np.array([1, -.5], np.float32), clip=.01)
            conditioned.reinforce_update(states, np.array([1, -.5], np.float32), clip=.01)
            np.testing.assert_array_equal(raw.weights, conditioned.weights)
            self.assertFalse(conditioned.last_preconditioning["active"])

    def test_bounded_update_moves_ordinary_probabilities_and_reports_both_groups(self):
        states = [(observation(), np.array([0, 1]), 0),
                  (observation(choice=True), np.array([2, 3]), 3)]
        raw, conditioned = policies("mlp", temperature=100, lr=1)
        for policy in (raw, conditioned):
            policy.w1.fill(0)
            policy.w1[0, 0] = 10
            policy.w2.fill(0)
        old = bounded_reinforce_update(raw, states, np.array([1, -1]), clip=8)
        new = bounded_reinforce_update(conditioned, states, np.array([1, -1]), clip=8)
        self.assertTrue(old["accepted"] and new["accepted"])
        old_tv = old["by_decision"]["ordinary_main_actions"]["mean_total_variation"]
        ordinary = new["by_decision"]["ordinary_main_actions"]
        self.assertGreater(ordinary["mean_total_variation"], 100 * old_tv)
        self.assertGreater(ordinary["mean_total_variation"], .001)
        self.assertLessEqual(new["mean_kl"], .01)
        self.assertLessEqual(new["max_kl"], .2)
        self.assertEqual(ordinary["sampled_states"], 1)
        self.assertEqual(new["by_decision"]["other_choices"]["sampled_states"], 1)
        self.assertEqual(new["preconditioning"]["scaled_rows"], 2)

    def test_unsafe_squared_temperature_fails_before_changing_weights(self):
        states = [(observation(), np.array([0, 1]), 0)]
        for temperature in (1e20, 1e308):
            for kind in ("linear", "mlp"):
                _, policy = policies(kind, temperature=temperature)
                original = policy.weights.copy()
                with self.assertRaisesRegex(ValueError, "squared temperature"):
                    bounded_reinforce_update(policy, states, 1)
                np.testing.assert_array_equal(policy.weights, original)

    def test_learner_routes_flag_and_reports_optimizer_and_reward_provenance(self):
        with tempfile.TemporaryDirectory() as directory:
            checkpoint = Path(directory) / "policy.npz"
            np.savez_compressed(checkpoint, weights=np.zeros((5, 82), np.float32),
                                obs_size=82, ordinary_action_temperature=20)
            learner = campaign.Learner(str(checkpoint), 1, .03, obs_size=82,
                                       max_update_kl=.01, temperature_preconditioning=True)
            audit = []
            trajectory = [{"p": 0, "a": 0, "l": [0, 1],
                           "o": base64.b64encode((observation() * 255).astype(np.uint8)).decode()}]
            result = learner.learn_iteration([{"kind": "vs_random", "seed": "fresh",
                                                "returns": [1, -1], "trajectory": trajectory}], audit=audit)
            self.assertTrue(learner.policy.temperature_preconditioning)
            self.assertTrue(audit[0]["temperature_preconditioning"])
            self.assertEqual(audit[0]["advantage"], 1)
            self.assertTrue(result["policy_updates"][0]["preconditioning"]["active"])

    def test_campaign_default_and_explicit_disable_are_recorded_and_passed_to_learner(self):
        calls = []
        class ConfiguredLearner(UpdatingLearner):
            def __init__(self, *args, **kwargs):
                calls.append(kwargs["temperature_preconditioning"])
                super().__init__(*args, **kwargs)
        def evaluate(task):
            return {"opponent": task["opponent"], "games": 18, "valid_games": 18,
                    "wins": 9, "draws": 0, "score": .5, "invalid_games": 0, "paired_samples": 9,
                    "score_interval": [.1, .9], "confidence": task["confidence"],
                    "panel_id": task["panel"]["panel_id"]}
        for enabled in (True, False):
            with tempfile.TemporaryDirectory() as directory:
                argv = ["campaign.py", "--iterations", "1", "--workers", "1",
                        "--games-per-iteration", "1", "--obs-size", "2", "--eval-games", "18",
                        "--run-dir", directory]
                if not enabled:
                    argv.append("--no-temperature-preconditioning")
                with (patch("sys.argv", argv), patch.object(campaign, "Learner", ConfiguredLearner),
                      patch.object(campaign.multiprocessing, "Pool", InlinePool),
                      patch.object(campaign, "_generate_chunk", return_value={"records": [], "games": 0, "generation_policy": {}}),
                      patch.object(campaign, "_evaluate_chunk", side_effect=evaluate),
                      patch.object(campaign, "source_metadata", return_value={"source_sha256": "fixed", "git_head": "fixed"}),
                      contextlib.redirect_stdout(io.StringIO())):
                    campaign.main()
                manifest = json.loads((Path(directory) / "manifest.json").read_text())
                self.assertIs(manifest["config"]["temperature_preconditioning"], enabled)
                self.assertIs(calls[-1], enabled)


if __name__ == "__main__":
    unittest.main()
