"""First tests for Cyberpunk OpenSpiel training: round-robin over the three
tournament lists, played end-to-end through the OpenSpiel game.

Usage (from python/, with the venv):
    ./.venv/bin/python selfplay_bench.py --games 4
    ./.venv/bin/python selfplay_bench.py --games 2 --expert

`--expert` adds benchmark games where the server's tactical expert (suggest
policy "expert") plays one seat against uniform-random.
"""

from __future__ import annotations

import argparse
import time
from collections import defaultdict

import pyspiel

import cyberpunk_bots_game  # noqa: F401 - registers cyberpunk_bots
from cyberpunk_bots_game import close_client

DECKS = [
    "openspiel-4y2r-smasher-tempo",
    "openspiel-4b2g-towerfall-control",
    "openspiel-4r2g-smasher-steel-dragon",
]

SHORT_NAMES = {
    "openspiel-4y2r-smasher-tempo": "4Y2R",
    "openspiel-4b2g-towerfall-control": "4B2G",
    "openspiel-4r2g-smasher-steel-dragon": "4R2G",
}


def _uniform_slot(rng: "random.Random", state: pyspiel.State) -> int:
    actions = state.legal_actions()
    return rng.choice(actions)


def play_game(game: pyspiel.Game, policies, rng) -> dict:
    """policies[player](game, state) -> action slot."""
    state = game.new_initial_state()
    steps = 0
    while not state.is_terminal():
        player = state.current_player()
        if player == pyspiel.PlayerId.TERMINAL or player == pyspiel.PlayerId.CHANCE:
            break
        action = policies[player](game, state, rng)
        state.apply_action(int(action))
        steps += 1
    return {
        "returns": tuple(state.returns()),
        "steps": steps,
        "turns": getattr(state, "_turn", 0),
    }


def random_policy(_game, state, rng):
    return _uniform_slot(rng, state)


def make_expert_policy(name: str):
    """Ask the bridge server's strategy for a move; falls back to random."""

    def policy(_game, state, rng):
        if not hasattr(state, "_session"):
            return _uniform_slot(rng, state)
        try:
            from bridge_client import BridgeError, client

            suggestion = client().suggest(state._session, name)
            return int(suggestion["slot"])
        except (BridgeError, Exception):  # noqa: BLE001 - benchmark fallback
            return _uniform_slot(rng, state)

    return policy


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--games", type=int, default=2, help="games per pairing per seat order")
    parser.add_argument("--expert", action="store_true", help="add expert-vs-random games")
    parser.add_argument("--seed", type=int, default=20261110)
    parser.add_argument(
        "--decks",
        type=str,
        default=",".join(DECKS),
        help="comma-separated bridge deck ids (default: all three lists)",
    )
    args = parser.parse_args()

    import random

    deck_ids = [deck.strip() for deck in args.decks.split(",") if deck.strip()]
    rng = random.Random(args.seed)

    records: dict[tuple[str, str], dict[str, float]] = defaultdict(
        lambda: {"wins": 0.0, "games": 0.0, "steps": 0.0}
    )

    def run_match(deck_a: str, deck_b: str, policies) -> None:
        game = cyberpunk_bots_game.create_game(deck_a, deck_b, seed=str(args.seed), max_steps=3000)
        started = time.time()
        result = play_game(game, policies, rng)
        elapsed = time.time() - started
        seat0 = result["returns"][0]
        label = (
            f"{SHORT_NAMES.get(deck_a, deck_a)} vs {SHORT_NAMES.get(deck_b, deck_b)}"
        )
        entry = records[(deck_a, deck_b)]
        entry["games"] += 1
        entry["steps"] += result["steps"]
        if seat0 > 0:
            entry["wins"] += 1
        elif seat0 == 0:
            entry["wins"] += 0.5
        print(
            f"  {label}: seat0={seat0:+.0f} steps={result['steps']} "
            f"turns={result['turns']} {elapsed:.1f}s"
        )

    print(f"Random-vs-random round robin ({args.games} games per pairing per seat order):")
    for index, deck_a in enumerate(deck_ids):
        for deck_b in deck_ids[index + 1 :]:
            for _ in range(args.games):
                run_match(deck_a, deck_b, (random_policy, random_policy))
                run_match(deck_b, deck_a, (random_policy, random_policy))

    if args.expert:
        print("Expert (tactical) vs random:")
        for deck_a in deck_ids:
            for deck_b in deck_ids:
                if deck_a == deck_b:
                    continue
                run_match(deck_a, deck_b, (make_expert_policy("expert"), random_policy))

    print("\nSummary (seat A win rate):")
    for (deck_a, deck_b), entry in sorted(records.items()):
        rate = entry["wins"] / entry["games"] if entry["games"] else 0.0
        avg_steps = entry["steps"] / entry["games"] if entry["games"] else 0.0
        print(
            f"  {SHORT_NAMES.get(deck_a, deck_a)} vs {SHORT_NAMES.get(deck_b, deck_b)}: "
            f"{rate:.2f} over {int(entry['games'])} games, avg {avg_steps:.0f} engine commands"
        )

    close_client()


if __name__ == "__main__":
    main()
