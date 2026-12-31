"""Regression checks for campaign reward attribution; no engine is started."""

from __future__ import annotations

import base64
import unittest

import numpy as np

from campaign import DRAW_PENALTY, Learner
from train_reinforce import LinearSoftmaxPolicy, MLPPolicy


def step(seat: int, action: int, observation: tuple[int, int] = (255, 0)) -> dict:
    return {
        "p": seat,
        "a": action,
        "l": [0, 1],
        "o": base64.b64encode(bytes(observation)).decode("ascii"),
    }


def game(kind: str, returns: list[int], trajectory: list[dict], seed: str = "test") -> dict:
    return {"kind": kind, "returns": returns, "trajectory": trajectory, "seed": seed}


class RecordingPolicy:
    def __init__(self) -> None:
        self.weights = np.zeros(1, dtype=np.float32)
        self.calls: list[tuple[list, np.ndarray]] = []

    def reinforce_update(self, transitions, advantage, clip=None):
        self.calls.append((list(transitions), np.asarray(advantage).copy()))
        return 0.0


def recording_learner(update_steps: int = 0) -> Learner:
    learner = Learner(None, seed=1, lr=0.1, obs_size=2, update_steps=update_steps)
    learner.policy = RecordingPolicy()
    return learner


class CampaignLearningTests(unittest.TestCase):
    def test_opposite_game_results_keep_opposite_signals_in_one_update(self):
        for update_steps in (0, 4):
            with self.subTest(update_steps=update_steps):
                learner = recording_learner(update_steps)
                records = [
                    game("vs_random", [1, -1], [step(0, 0), step(1, 1), step(0, 1)], "win"),
                    game("vs_random", [-1, 1], [step(0, 1), step(1, 0), step(0, 0)], "loss"),
                ]
                audit = []
                stats = learner.learn_iteration(records, audit=audit)
                self.assertEqual(len(learner.policy.calls), 1)
                transitions, advantages = learner.policy.calls[0]
                self.assertEqual([item[2] for item in transitions], [0, 1, 1, 0])
                np.testing.assert_array_equal(advantages, [1, 1, -1, -1])
                self.assertEqual(stats["steps"], 4)
                self.assertEqual(stats["ignored_opponent_steps"], 2)
                self.assertEqual(stats["seat0"]["games"], 2)
                self.assertEqual(stats["seat1"]["games"], 0)
                self.assertEqual([entry["seed"] for entry in audit], ["win", "loss"])
                self.assertEqual([entry["advantage"] for entry in audit], [1, -1])
                self.assertEqual([entry["actions"] for entry in audit], [[0, 1], [1, 0]])

    def test_each_opponent_mix_trains_only_candidate_seats(self):
        cases = {
            "self": [0, 1],
            "vs_random": [0],
            "as_random": [1],
            "vs_greedy": [0],
            "as_greedy": [1],
            "vs_oracle": [0],
            "as_oracle": [1],
            "vs_league": [0],
            "as_league": [1],
        }
        for update_steps in (0, 1):
            for kind, expected_seats in cases.items():
                with self.subTest(update_steps=update_steps, kind=kind):
                    learner = recording_learner(update_steps)
                    audit = []
                    stats = learner.learn_iteration(
                        [game(kind, [1, -1], [step(0, 0), step(1, 1)])], audit=audit
                    )
                    self.assertEqual([entry["seat"] for entry in audit], expected_seats)
                    transitions, advantages = learner.policy.calls[0]
                    self.assertEqual([item[2] for item in transitions], expected_seats)
                    np.testing.assert_array_equal(advantages, [1 if seat == 0 else -1 for seat in expected_seats])
                    self.assertEqual(stats["ignored_opponent_steps"], 2 - len(expected_seats))

    def test_online_batches_use_the_baseline_from_before_each_update(self):
        learner = recording_learner(update_steps=1)
        audit = []
        stats = learner.learn_iteration(
            [
                game("vs_random", [1, -1], [step(0, 0)], "win"),
                game("vs_random", [-1, 1], [step(0, 1)], "loss"),
                game("vs_random", [0, 0], [step(0, 1)], "draw"),
            ],
            audit=audit,
        )
        self.assertEqual(stats["updates"], 3)
        self.assertEqual(stats["games"], 3)
        np.testing.assert_allclose([entry["baseline"] for entry in audit], [0, 0.1, -0.01])
        np.testing.assert_allclose([entry["advantage"] for entry in audit], [1, -1.1, -0.29])
        for (_, actual), entry in zip(learner.policy.calls, audit, strict=True):
            np.testing.assert_allclose(actual, [entry["return"] - entry["baseline"]])
        self.assertEqual(audit[-1]["raw_return"], 0)
        self.assertEqual(audit[-1]["return"], DRAW_PENALTY)

    def test_draw_penalty_applies_to_both_self_play_seats(self):
        learner = recording_learner()
        learner.baseline = 0.25
        audit = []
        learner.learn_iteration([game("self", [0, 0], [step(0, 0), step(1, 1)])], audit=audit)
        np.testing.assert_allclose(learner.policy.calls[0][1], [-0.55, -0.55])
        self.assertEqual([entry["raw_return"] for entry in audit], [0, 0])
        self.assertEqual([entry["return"] for entry in audit], [DRAW_PENALTY, DRAW_PENALTY])

    def test_opposite_outcomes_change_distinct_observation_features(self):
        for update_steps in (0, 2):
            with self.subTest(update_steps=update_steps):
                learner = Learner(None, seed=1, lr=0.1, obs_size=2, update_steps=update_steps)
                learner.policy.weights.fill(0)
                learner.learn_iteration([
                    game("vs_random", [1, -1], [step(0, 0, (255, 0))]),
                    game("vs_random", [-1, 1], [step(0, 0, (0, 255))]),
                ])
                # A zero mean game result must not cancel learning in both states.
                np.testing.assert_allclose(learner.policy.weights[:2], [[0.05, -0.05], [-0.05, 0.05]])
                self.assertGreater(learner.policy.probs(np.array([1, 0]), np.array([0, 1]))[0], 0.5)
                self.assertLess(learner.policy.probs(np.array([0, 1]), np.array([0, 1]))[0], 0.5)

    def test_no_candidate_actions_means_no_update(self):
        learner = recording_learner(update_steps=1)
        stats = learner.learn_iteration([game("vs_random", [1, -1], [step(1, 0)])])
        self.assertEqual(learner.policy.calls, [])
        self.assertEqual(stats["steps"], 0)
        self.assertEqual(stats["updates"], 0)
        self.assertEqual(stats["ignored_opponent_steps"], 1)

    def test_unknown_mix_is_rejected_instead_of_training_opponents(self):
        learner = recording_learner()
        with self.assertRaisesRegex(ValueError, "unknown campaign opponent mix"):
            learner.learn_iteration([game("unknown", [1, -1], [step(0, 0)])])
        self.assertEqual(learner.policy.calls, [])

    def test_rejected_update_restores_mlp_layer_views(self):
        learner = Learner(None, seed=1, lr=0.1, obs_size=2, hidden=2)
        learner.policy.w1[:] = [[1, 0], [0, 1]]
        learner.policy.w2[:2] = [[0.1, 0.2], [0.3, 0.4]]
        original = learner.policy.weights.copy()
        weights_object = learner.policy.weights

        def corrupt_update(*args, **kwargs):
            learner.policy.weights.fill(np.nan)
            return float("nan")

        learner.policy.reinforce_update = corrupt_update
        stats = learner.learn_iteration([game("self", [1, -1], [step(0, 0), step(1, 1)])])
        self.assertIs(learner.policy.weights, weights_object)
        np.testing.assert_array_equal(learner.policy.weights, original)
        np.testing.assert_array_equal(learner.policy.w1, [[1, 0], [0, 1]])
        np.testing.assert_allclose(learner.policy.w2[:2], [[0.1, 0.2], [0.3, 0.4]])
        self.assertEqual(stats["refused"], 1)
        self.assertEqual(learner.refused_updates, 1)


class WeightedPolicyGradientTests(unittest.TestCase):
    @staticmethod
    def policy(kind: str):
        if kind == "linear":
            policy = LinearSoftmaxPolicy(obs_size=2, num_actions=3, seed=4, lr=0.1)
        else:
            policy = MLPPolicy(obs_size=2, num_actions=3, hidden=2, seed=4, lr=0.1)
            # Positive pre-activations keep the finite difference away from ReLU corners.
            policy.w1[:] = [[0.3, 0.2], [0.1, 0.4]]
            policy.w2[:] = [[0.2, 0.1], [0.05, -0.1], [-0.1, 0.2]]
        return policy

    @staticmethod
    def transitions():
        return [
            (np.array([1, 0.3], dtype=np.float32), np.array([0, 1]), 0),
            (np.array([0.2, 1], dtype=np.float32), np.array([0, 1, 2]), 0),
        ]

    def test_weighted_gradient_matches_finite_difference(self):
        advantages = np.array([1, -1], dtype=np.float32)
        transitions = self.transitions()
        for kind in ("linear", "mlp"):
            with self.subTest(kind=kind):
                policy = self.policy(kind)
                original = policy.weights.copy()

                def objective():
                    value = sum(
                        float(advantage) * np.log(policy.probs(observation, legal)[np.where(legal == action)[0][0]])
                        for (observation, legal, action), advantage in zip(transitions, advantages, strict=True)
                    )
                    return value / len(transitions) if kind == "mlp" else value

                flat = policy.weights.reshape(-1)
                numerical = np.zeros_like(flat)
                epsilon = 1e-3
                for index in range(flat.size):
                    value = float(flat[index])
                    flat[index] = value + epsilon
                    upper = objective()
                    flat[index] = value - epsilon
                    lower = objective()
                    flat[index] = value
                    numerical[index] = (upper - lower) / (2 * epsilon)
                policy.reinforce_update(transitions, advantages)
                actual = (policy.weights - original).reshape(-1) / policy.lr
                np.testing.assert_allclose(actual, numerical, rtol=2e-3, atol=3e-5)

    def test_scalar_advantage_matches_constant_vector(self):
        for kind in ("linear", "mlp"):
            with self.subTest(kind=kind):
                scalar = self.policy(kind)
                vector = self.policy(kind)
                scalar.reinforce_update(self.transitions(), 0.75, clip=0.2)
                vector.reinforce_update(self.transitions(), np.array([0.75, 0.75]), clip=0.2)
                np.testing.assert_array_equal(scalar.weights, vector.weights)

    def test_invalid_advantage_vectors_do_not_change_weights(self):
        for kind in ("linear", "mlp"):
            for advantage in (np.array([1]), np.array([1, np.nan]), np.array([[1, -1]])):
                with self.subTest(kind=kind, advantage=advantage):
                    policy = self.policy(kind)
                    original = policy.weights.copy()
                    with self.assertRaises(ValueError):
                        policy.reinforce_update(self.transitions(), advantage)
                    np.testing.assert_array_equal(policy.weights, original)

    def test_clipping_bounds_applied_weight_changes(self):
        for kind in ("linear", "mlp"):
            with self.subTest(kind=kind):
                policy = self.policy(kind)
                original = policy.weights.copy()
                policy.reinforce_update(self.transitions(), np.array([1000, -1000]), clip=0.05)
                self.assertLessEqual(float(np.abs(policy.weights - original).max()), 0.005001)


if __name__ == "__main__":
    unittest.main()
