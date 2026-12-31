"""Deck pools: named ids, pair coverage, and the per-chunk deal."""

from __future__ import annotations

import unittest
from collections import Counter

from deck_pools import (
    AUTHORED_DECKS,
    DECK_POOLS,
    TOURNAMENT_DECKS,
    balanced_deal,
    chunk_pairings,
    evaluation_pairings,
    training_pairings,
)


class DeckPoolTests(unittest.TestCase):
    def test_pools_name_each_deck_once_and_skip_the_meta_copies(self):
        for pool, decks in DECK_POOLS.items():
            with self.subTest(pool=pool):
                self.assertEqual(len(decks), len(set(decks)))
                self.assertFalse(any(deck.startswith("meta-") for deck in decks))
        self.assertEqual(DECK_POOLS["extended"], TOURNAMENT_DECKS + AUTHORED_DECKS)
        self.assertEqual(len(AUTHORED_DECKS), 15)
        self.assertTrue(all(deck.startswith("authored-") for deck in AUTHORED_DECKS))

    def test_tournament_keeps_its_historical_pairs(self):
        self.assertEqual(
            evaluation_pairings(),
            tuple((first, second) for first in TOURNAMENT_DECKS for second in TOURNAMENT_DECKS),
        )
        self.assertEqual(len(evaluation_pairings()), 9)
        self.assertCountEqual(
            training_pairings(),
            [(first, second) for first in TOURNAMENT_DECKS for second in TOURNAMENT_DECKS if first != second],
        )

    def test_wider_pools_hold_each_matchup_once_including_mirrors(self):
        for pool, decks in (("authored", AUTHORED_DECKS), ("extended", TOURNAMENT_DECKS + AUTHORED_DECKS)):
            with self.subTest(pool=pool):
                pairs = evaluation_pairings(pool)
                matchups = {frozenset((first, second)) for first in decks for second in decks}
                self.assertEqual(len(pairs), len(matchups))
                self.assertEqual(len(set(pairs)), len(pairs))
                self.assertCountEqual([frozenset(pair) for pair in pairs], matchups)
                self.assertEqual(training_pairings(pool), pairs)

    def test_unknown_pools_are_rejected(self):
        for build in (evaluation_pairings, training_pairings):
            with self.subTest(build=build.__name__), self.assertRaisesRegex(ValueError, "unknown deck pool"):
                build("myths")
        with self.assertRaisesRegex(ValueError, "unknown deck pool"):
            chunk_pairings("myths", "train:1:1:0:self")

    def test_each_chunk_is_dealt_the_whole_pool_from_where_its_seed_says(self):
        for pool in DECK_POOLS:
            deal = list(balanced_deal(pool))
            with self.subTest(pool=pool):
                self.assertCountEqual(deal, training_pairings(pool))
                for key in ("train:1:1:0:self", "train:1:1:0:vs_greedy", "train:2:1:0:self"):
                    start = deal.index(tuple(chunk_pairings(pool, key)[0]))
                    self.assertEqual(chunk_pairings(pool, key), [list(pair) for pair in deal[start:] + deal[:start]])
                self.assertEqual(chunk_pairings(pool, "k"), chunk_pairings(pool, "k"))
        starts = {tuple(chunk_pairings("extended", f"train:1:1:{chunk}:self")[0]) for chunk in range(12)}
        self.assertEqual(len(starts), 12)

    def test_every_stretch_of_the_deal_uses_the_whole_pool(self):
        deal = list(balanced_deal("extended"))
        self.assertEqual(deal[:18], [(deck, deck) for deck in DECK_POOLS["extended"]])
        for window, fewest, heaviest in ((18, 17, None), (36, 18, 5), (72, 18, 10)):
            for start in range(len(deal)):
                counts = Counter(deck for pair in (deal + deal)[start:start + window] for deck in pair)
                with self.subTest(window=window, start=start):
                    self.assertGreaterEqual(len(counts), fewest)
                    if heaviest is not None:
                        self.assertLessEqual(max(counts.values()), heaviest)


if __name__ == "__main__":
    unittest.main()
