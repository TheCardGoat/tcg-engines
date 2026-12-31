"""Named deck pools for Cyberpunk training and paired evaluation.

Every id here resolves in the bridge (`tools/openspiel/src/decks.ts`). The
three tournament lists keep their historical bridge ids; the fifteen authored
archetypes are the shared bot-lab pool. Its `meta-*` copies of the tournament
lists are left out, so no deck sits in a pool twice.
"""

from __future__ import annotations

import zlib
from functools import lru_cache

TOURNAMENT_DECKS = (
    "openspiel-4y2r-smasher-tempo",
    "openspiel-4b2g-towerfall-control",
    "openspiel-4r2g-smasher-steel-dragon",
)
AUTHORED_DECKS = (
    "authored-overwatch-recharge-control",
    "authored-alt-gears-multiplied-economy",
    "authored-yorinobu-two-units-for-one",
    "authored-cyberpsychosis-deadman-burst-insurance",
    "authored-johnny-fight-ready-steal",
    "authored-hanako-netdriver-gigs-draw-engine",
    "authored-oda-industrial-assembly-pairs-plateaus",
    "authored-judy-top-deck-discount",
    "authored-relic-placide-surgical-reanimation",
    "authored-relic-smasher-total-sweep",
    "authored-ryg-low-cost-value",
    "authored-ryb-low-cost-tempo",
    "authored-rry-llorona-steel-dragon",
    "authored-bbg-towerfall-control",
    "authored-rry-detonate-gear-curve",
)
DECK_POOLS = {
    "tournament": TOURNAMENT_DECKS,
    "authored": AUTHORED_DECKS,
    "extended": TOURNAMENT_DECKS + AUTHORED_DECKS,
}


def evaluation_pairings(pool: str = "tournament") -> tuple[tuple[str, str], ...]:
    """Deck pairs an evaluation panel covers, in a fixed order.

    The tournament pool keeps its nine historical ordered pairs. A wider pool
    holds each deck's mirror and each cross pair once, because a panel already
    plays every pair with the two policies in both seats.
    """
    try:
        decks = DECK_POOLS[pool]
    except KeyError:
        raise ValueError(
            f"unknown deck pool {pool!r}; choose from {', '.join(DECK_POOLS)}"
        ) from None
    if pool == "tournament":
        return tuple((first, second) for first in decks for second in decks)
    return tuple(
        (decks[first], decks[second])
        for first in range(len(decks))
        for second in range(first, len(decks))
    )


def training_pairings(pool: str = "tournament") -> tuple[tuple[str, str], ...]:
    """Deck pairs training games are drawn from.

    The tournament pool keeps its historical six cross pairs; the wider pools
    train on exactly the pairs their panels evaluate.
    """
    if pool == "tournament":
        return (
            (TOURNAMENT_DECKS[0], TOURNAMENT_DECKS[1]),
            (TOURNAMENT_DECKS[1], TOURNAMENT_DECKS[2]),
            (TOURNAMENT_DECKS[2], TOURNAMENT_DECKS[0]),
            (TOURNAMENT_DECKS[1], TOURNAMENT_DECKS[0]),
            (TOURNAMENT_DECKS[2], TOURNAMENT_DECKS[1]),
            (TOURNAMENT_DECKS[0], TOURNAMENT_DECKS[2]),
        )
    return evaluation_pairings(pool)


@lru_cache(maxsize=None)
def balanced_deal(pool: str) -> tuple[tuple[str, str], ...]:
    """Training pairings ordered so that every stretch uses the decks evenly.

    Always take the remaining pair whose two decks have been used least so
    far; ties keep the pool's pair order. Mirrors come first, then the pairs
    spread round-robin-like across decks.
    """
    remaining = list(training_pairings(pool))
    used = dict.fromkeys(DECK_POOLS[pool], 0)
    deal = []
    while remaining:
        lightest = min(
            range(len(remaining)),
            key=lambda index: used[remaining[index][0]] + used[remaining[index][1]],
        )
        pair = remaining.pop(lightest)
        used[pair[0]] += 1
        used[pair[1]] += 1
        deal.append(pair)
    return tuple(deal)


def chunk_pairings(pool: str, key: str) -> list[list[str]]:
    """Order a pool's training pairings for one generation chunk.

    The bridge deals pairings round-robin from its first entry, so a chunk
    smaller than the pool plays the leading entries of the balanced deal,
    starting where its seed says.
    """
    deal = balanced_deal(pool)
    start = zlib.crc32(key.encode()) % len(deal)
    return [list(pair) for pair in deal[start:] + deal[:start]]
