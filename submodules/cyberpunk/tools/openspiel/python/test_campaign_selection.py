"""Regression checks for campaign selection and incumbent preservation."""

import unittest

from campaign import Learner, challenger_rank, promotion_decision, reference_score


def reference(score=0.6, *, panel="fixed", invalid=0):
    return {"score": score, "panel_id": panel, "invalid_games": invalid}


def direct(lower=0.6, *, invalid=0):
    return {"score": 0.8, "score_interval": [lower, 1.0], "confidence": 0.99,
            "games": 180, "valid_games": 180 - invalid,
            "invalid_games": invalid, "paired_samples": 90, "panel_id": "direct"}


class CampaignSelectionTests(unittest.TestCase):
    def test_high_reference_score_cannot_replace_direct_improvement(self):
        incumbent = {"random": reference(0.5), "greedy": reference(0.5)}
        candidate = {"random": reference(0.9), "greedy": reference(0.9)}
        result = promotion_decision(candidate, incumbent, direct(lower=0.49))
        self.assertFalse(result["promote"])
        self.assertIn("improvement_not_established", result["reason"])

    def test_invalid_games_panel_changes_and_reference_regressions_reject(self):
        incumbent = {"random": reference(), "greedy": reference()}
        for changed in (reference(invalid=1), reference(panel="changed"), reference(0.4)):
            with self.subTest(changed=changed):
                candidate = {"random": reference(0.9), "greedy": changed}
                self.assertFalse(promotion_decision(candidate, incumbent, direct())["promote"])
        self.assertFalse(promotion_decision(incumbent, incumbent, direct(invalid=1))["promote"])

    def test_clean_improvement_passes_and_composite_uses_full_scale(self):
        incumbent = {"random": reference(0.5), "greedy": reference(0.5)}
        candidate = {"random": reference(0.7), "greedy": reference(0.6)}
        self.assertTrue(promotion_decision(candidate, incumbent, direct())["promote"])
        self.assertAlmostEqual(reference_score({"random": reference(1), "greedy": reference(1)}), 1)
        self.assertAlmostEqual(reference_score({"random": reference(1), "greedy": reference(1), "oracle-fast": reference(1)}), 1)

    def test_challenger_uses_frozen_champion_not_reference_or_moving_incumbent(self):
        def candidate(iteration, champion_score, composite):
            head = {**direct(), "score": champion_score}
            return {
                "iteration": iteration, "composite": composite,
                "champion_head_to_head": head, "head_to_head": direct(),
                "references": {"random": direct()},
            }

        iteration_8 = candidate(8, 89 / 180, 0.91358)
        iteration_16 = candidate(16, 100 / 180, 0.91111)
        self.assertGreater(challenger_rank(iteration_16), challenger_rank(iteration_8))
        self.assertGreater(challenger_rank(iteration_16), challenger_rank(candidate(20, 100 / 180, 0.91111)))
        self.assertGreater(challenger_rank(iteration_16), challenger_rank(candidate(4, 100 / 180, 0.9)))
        iteration_16["champion_head_to_head"]["paired_samples"] -= 1
        self.assertIsNone(challenger_rank(iteration_16))
        iteration_8["references"]["random"]["invalid_games"] = 1
        self.assertIsNone(challenger_rank(iteration_8))

    def test_linear_warm_start_keeps_policy_matrix_shape(self):
        import tempfile
        from pathlib import Path
        import numpy as np
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "linear.npz"
            weights = np.ones((65536, 2), dtype=np.float32)
            np.savez_compressed(path, weights=weights, obs_size=2, hidden=0)
            learner = Learner(str(path), seed=1, lr=0.1, obs_size=3)
            self.assertEqual(learner.policy.weights.shape, (65536, 3))
            np.testing.assert_array_equal(learner.policy.scores(np.ones(3), np.array([0, 1])), [2, 2])


if __name__ == "__main__":
    unittest.main()
