import unittest

from evaluation import make_panel, paired_score_interval, selection_decision
from prepare_registry import validate_result


class ProposalTests(unittest.TestCase):
    def setUp(self):
        panel = make_panel("fresh", 180, purpose="holdout")
        self.manifest = dict(reserved_holdout_panel=panel, reference_champion={"file_sha256": "old"},
                             config={"min_improvement": 0.0})
        self.done = dict(completed=True, source_unchanged=True,
                         candidate={"artifact": {"file_sha256": "new"}})
        scores = [1.] * 90
        pairs = [
            dict(deck_pair_id=p["id"], engine_seed=f"{p['seed_base']}:{i}",
                 candidate_scores=[1., 1.], termination_reasons=["natural", "natural"])
            for p in panel["pairings"] for i in range(p["games_per_leg"])
        ]
        result = dict(panel_id=panel["panel_id"], purpose="holdout", score=1., confidence=.95,
                      games=180, wins=180, losses=0, draws=0, invalid_games=0, valid_games=180,
                      paired_samples=90, pairs=pairs, paired_scores=scores,
                      score_interval=paired_score_interval(scores))
        self.report = dict(panel=panel, source_unchanged=True, checkpoints_unchanged=True,
                           incumbent={"file_sha256": "old"}, candidate={"file_sha256": "new"},
                           head_to_head=result, decision=selection_decision(result))

    def check(self):
        validate_result(self.manifest, self.done, self.report, "old", "new")

    def test_complete_comparison(self):
        self.check()

    def test_stale_champion(self):
        with self.assertRaises(ValueError):
            validate_result(self.manifest, self.done, self.report, "other", "new")

    def test_non_natural_game(self):
        self.report["head_to_head"]["pairs"][0]["termination_reasons"][0] = "cap"
        with self.assertRaises(ValueError):
            self.check()

    def test_changed_seed(self):
        self.report["head_to_head"]["pairs"][0]["engine_seed"] = "reused"
        with self.assertRaises(ValueError):
            self.check()

    def test_forged_interval(self):
        self.report["head_to_head"]["score_interval"] = [1., 1.]
        with self.assertRaises(ValueError):
            self.check()

    def test_selection_panel(self):
        self.report["panel"] = make_panel("fresh", 180, purpose="selection")
        with self.assertRaises(ValueError):
            self.check()
