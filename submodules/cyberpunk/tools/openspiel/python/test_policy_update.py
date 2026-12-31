"""Numerical tests for bounded updates; no engine or game process is used."""

from __future__ import annotations

import unittest

import numpy as np

from campaign import Learner
from policy_update import _choice_sample, bounded_reinforce_update
from test_campaign_learning import game, step
from train_reinforce import LinearSoftmaxPolicy, MLPPolicy


class FixedProposalPolicy:
    def __init__(self, delta=(10.0, -10.0)):
        self.weights = np.zeros(2, dtype=np.float32)
        self.delta = np.asarray(delta, dtype=np.float32)
        self.calls = 0

    def probs(self, observation, legal):
        return np.exp(self.log_probs(observation, legal))

    def log_probs(self, observation, legal):
        scores = self.weights[legal].astype(np.float64) * observation[0]
        shifted = scores - scores.max()
        return shifted - np.log(np.exp(shifted).sum())

    def reinforce_update(self, transitions, advantage, clip=None):
        self.calls += 1
        self.weights += self.delta
        return float(np.abs(self.delta).max())


def transition(value=1.0, legal=(0, 1)):
    return np.array([value], dtype=np.float32), np.array(legal, dtype=np.int64), legal[0]


class BoundedUpdateTests(unittest.TestCase):
    def test_large_proposal_is_backtracked_without_fitting_again(self):
        policy = FixedProposalPolicy()
        result = bounded_reinforce_update(policy, [transition()], 1.0, max_update_kl=0.01)
        self.assertEqual(policy.calls, 1)
        self.assertTrue(result["accepted"])
        self.assertFalse(result["rejected"])
        self.assertGreater(result["backtracks"], 0)
        self.assertLess(result["accepted_scale"], 1)
        self.assertLessEqual(result["mean_kl"], 0.01)
        self.assertLessEqual(result["max_kl"], 0.2)
        self.assertGreater(result["mean_total_variation"], 0)
        np.testing.assert_allclose(policy.weights, policy.delta * result["accepted_scale"])

    def test_rare_state_limit_also_controls_an_update(self):
        policy = FixedProposalPolicy((0.1, -0.1))
        transitions = [transition(0.001)] * 99 + [transition(100)]
        result = bounded_reinforce_update(policy, transitions, 1.0, max_update_kl=0.01)
        self.assertTrue(result["accepted"])
        self.assertLessEqual(result["mean_kl"], 0.01)
        self.assertLessEqual(result["max_kl"], 0.2)
        self.assertGreater(result["backtracks"], 0)

    def test_rejected_proposal_restores_array_and_mlp_views(self):
        policy = MLPPolicy(obs_size=1, num_actions=2, hidden=1, seed=1, lr=1)
        policy.w1[:] = 1
        original = policy.weights.copy()
        original_array = policy.weights
        calls = []

        def oversized(*args, **kwargs):
            calls.append(1)
            policy.w2[:] = [[100], [-100]]
            return 100.0

        policy.reinforce_update = oversized
        result = bounded_reinforce_update(policy, [transition()], 1.0, max_update_kl=0.01, max_backtracks=0)
        self.assertEqual(calls, [1])
        self.assertFalse(result["accepted"])
        self.assertTrue(result["rejected"])
        self.assertEqual(result["reason"], "kl_limit")
        self.assertIs(policy.weights, original_array)
        np.testing.assert_array_equal(policy.weights, original)
        np.testing.assert_array_equal(policy.w1, [[1]])
        np.testing.assert_array_equal(policy.w2, [[0], [0]])
        self.assertEqual(result["mean_kl"], 0)

    def test_nonfinite_proposal_is_rejected_in_place(self):
        policy = FixedProposalPolicy((float("nan"), 0))
        original_array = policy.weights
        result = bounded_reinforce_update(policy, [transition()], 1.0)
        self.assertEqual(policy.calls, 1)
        self.assertEqual(result["reason"], "nonfinite_proposal")
        self.assertTrue(result["rejected"])
        self.assertIs(policy.weights, original_array)
        np.testing.assert_array_equal(policy.weights, [0, 0])

    def test_single_legal_steps_need_no_fit_or_probability_probe(self):
        policy = FixedProposalPolicy()
        result = bounded_reinforce_update(policy, [transition(legal=(0,))], 1.0)
        self.assertEqual(policy.calls, 0)
        self.assertEqual(result["reason"], "no_choice_states")
        self.assertEqual(result["sampled_states"], 0)
        self.assertFalse(result["rejected"])
        np.testing.assert_array_equal(policy.weights, [0, 0])

    def test_probe_sampling_is_bounded_deterministic_and_choice_only(self):
        transitions = [transition(index + 1) for index in range(100)]
        transitions.insert(0, transition(-1, legal=(0,)))
        samples = [_choice_sample(transitions, 5) for _ in range(2)]
        expected = [1, 25, 50, 75, 100]
        for sample in samples:
            self.assertEqual([int(item[0][0]) for item in sample], expected)
        policy = FixedProposalPolicy((0.00001, -0.00001))
        result = bounded_reinforce_update(policy, transitions, 1.0, max_states=5)
        self.assertEqual(result["choice_states"], 100)
        self.assertEqual(result["sampled_states"], 5)

    def test_small_scalar_and_weighted_proposals_match_unbounded_math(self):
        transitions = [transition(1), transition(0.5)]
        for kind in ("linear", "mlp"):
            for advantages in (0.5, np.array([1, -1], dtype=np.float32)):
                with self.subTest(kind=kind, advantages=advantages):
                    if kind == "linear":
                        guarded = LinearSoftmaxPolicy(1, 2, seed=4, lr=0.001)
                        direct = LinearSoftmaxPolicy(1, 2, seed=4, lr=0.001)
                    else:
                        guarded = MLPPolicy(1, 2, hidden=1, seed=4, lr=0.001)
                        direct = MLPPolicy(1, 2, hidden=1, seed=4, lr=0.001)
                        for policy in (guarded, direct):
                            policy.w1[:] = 1
                            policy.w2[:] = [[0.1], [-0.1]]
                    direct.reinforce_update(transitions, advantages)
                    result = bounded_reinforce_update(guarded, transitions, advantages)
                    self.assertTrue(result["accepted"])
                    self.assertEqual(result["accepted_scale"], 1)
                    np.testing.assert_array_equal(guarded.weights, direct.weights)

    def test_underflowed_tiny_tail_does_not_reject_a_small_kl_update(self):
        policy = FixedProposalPolicy((0, -1000))
        policy.weights[:] = [0, -700]
        observation, legal, _ = transition()
        self.assertGreater(policy.probs(observation, legal)[1], 0)
        result = bounded_reinforce_update(policy, [transition()], 1.0, max_backtracks=0)
        self.assertTrue(result["accepted"])
        self.assertEqual(result["accepted_scale"], 1)
        self.assertEqual(policy.calls, 1)
        self.assertEqual(policy.probs(observation, legal)[1], 0)
        self.assertGreater(result["mean_kl"], 0)
        self.assertLess(result["mean_kl"], 1e-100)
        self.assertAlmostEqual(result["mean_kl"] / np.exp(-700), 1000)

    def test_substantial_probability_collapse_is_still_rejected(self):
        policy = FixedProposalPolicy((1000, -1000))
        result = bounded_reinforce_update(policy, [transition()], 1.0, max_backtracks=0)
        self.assertTrue(result["rejected"])
        self.assertEqual(result["reason"], "kl_limit")
        np.testing.assert_array_equal(policy.weights, [0, 0])

    def test_real_policies_keep_finite_logs_for_underflowed_tails(self):
        for kind in ("linear", "mlp"):
            with self.subTest(kind=kind):
                if kind == "linear":
                    policy = LinearSoftmaxPolicy(1, 2, seed=1)
                    policy.weights[:] = [[1000], [-1000]]
                else:
                    policy = MLPPolicy(1, 2, hidden=1, seed=1, lr=1)
                    policy.w1[:] = 1
                    policy.w2[:] = [[1000], [-1000]]
                observation, legal, _ = transition()
                logs = policy.log_probs(observation, legal)
                np.testing.assert_array_equal(logs, [0, -2000])
                np.testing.assert_array_equal(np.exp(logs), policy.probs(observation, legal))

    def test_invalid_proposal_log_probabilities_are_rejected(self):
        for invalid in ([0, float("-inf")], [0, float("nan")], [0, 1], [-1, -1]):
            with self.subTest(invalid=invalid):
                policy = FixedProposalPolicy()
                original_log_probs = policy.log_probs
                policy.log_probs = lambda obs, legal: (
                    np.asarray(invalid) if policy.calls else original_log_probs(obs, legal)
                )
                result = bounded_reinforce_update(policy, [transition()], 1.0, max_backtracks=0)
                self.assertTrue(result["rejected"])
                np.testing.assert_array_equal(policy.weights, [0, 0])

    def test_invalid_limits_fail_before_the_proposal(self):
        for options in (
            {"max_update_kl": 0}, {"max_update_kl": float("nan")},
            {"max_states": 0}, {"max_backtracks": -1}, {"max_state_kl_multiplier": 0.5},
        ):
            with self.subTest(options=options):
                policy = FixedProposalPolicy()
                with self.assertRaises(ValueError):
                    bounded_reinforce_update(policy, [transition()], 1.0, **options)
                self.assertEqual(policy.calls, 0)

    def test_fitting_exception_restores_weights_before_propagating(self):
        policy = FixedProposalPolicy()

        def fail(*args, **kwargs):
            policy.weights[:] = 100
            raise ValueError("bad update")

        policy.reinforce_update = fail
        with self.assertRaisesRegex(ValueError, "bad update"):
            bounded_reinforce_update(policy, [transition()], 1.0)
        np.testing.assert_array_equal(policy.weights, [0, 0])

    def test_learner_records_bound_metrics_and_preserves_signal_routing(self):
        learner = Learner(None, seed=1, lr=10, obs_size=2, max_update_kl=0.01)
        learner.policy.weights.fill(0)
        audit = []
        stats = learner.learn_iteration([
            game("vs_random", [1, -1], [step(0, 0), step(1, 1)], "win"),
            game("vs_random", [-1, 1], [step(0, 0, (0, 255)), step(1, 1)], "loss"),
        ], audit=audit)
        self.assertEqual([entry["advantage"] for entry in audit], [1, -1])
        self.assertEqual(stats["ignored_opponent_steps"], 2)
        self.assertEqual(stats["steps"], 2)
        self.assertEqual(len(stats["policy_updates"]), 1)
        self.assertLessEqual(stats["policy_updates"][0]["mean_kl"], 0.01)
        self.assertGreater(learner.policy.weights[0, 0], 0)
        self.assertLess(learner.policy.weights[0, 1], 0)


if __name__ == "__main__":
    unittest.main()
