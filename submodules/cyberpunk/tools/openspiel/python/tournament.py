#!/usr/bin/env python3
"""Round-robin strategy tournament over the three meta decks.

Plays every ordered strategy pair (A as player one, then B as player one —
both seat orders are covered by the full matrix) on each of the three
tournament lists, with deterministic seeds per (pair, deck), so re-running
with the same tag reproduces every game exactly and any two runs are directly
comparable. This is the baseline instrument for a "strategy round":

    1. ./tournament.py --tag baseline              # snapshot the field
    2. ... improve one strategy (train / tune / swap algorithm) ...
    3. ./tournament.py --tag after-change          # same seeds, paired deltas
    4. ./tournament.py --compare baseline after-change

Output: results.json (full matrix), leaderboard.md (ranked table with
per-deck breakdown), both under runs/tournaments/<tag>/.

    ./.venv/bin/python tournament.py --tag baseline --games 40
    ./.venv/bin/python tournament.py --tag mlp-test \
        --strategies champion-v2,champion-v1,greedy,expert --games 60
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

from bridge_client import BridgeClient
from cyberpunk_bots_game import close_client
from strategies import resolve_pair

DECKS = [
    "openspiel-4y2r-smasher-tempo",
    "openspiel-4b2g-towerfall-control",
    "openspiel-4r2g-smasher-steel-dragon",
]
DECK_SHORT = {
    "openspiel-4y2r-smasher-tempo": "4Y2R",
    "openspiel-4b2g-towerfall-control": "4B2G",
    "openspiel-4r2g-smasher-steel-dragon": "4R2G",
}


def play_pair(client: BridgeClient, a: str, b: str, deck_pair: list[str], games: int, seed: str, max_steps: int) -> dict:
    seat_pair, _info = resolve_pair(client, a, b)
    started = time.time()
    result = client.bulk_self_play(
        {
            "pairings": [deck_pair],
            "games": games,
            "seed": seed,
            "maxSteps": max_steps,
            "seatPolicies": seat_pair,
            "trajectories": False,
        }
    )
    summary = result["summary"]
    return {
        "a": a,
        "b": b,
        "deck": deck_pair,
        "games": summary["games"],
        "aWins": summary["p1Wins"],
        "bWins": summary["p2Wins"],
        "draws": summary["draws"],
        "seconds": round(time.time() - started, 1),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--strategies",
        type=str,
        default="champion-v2,champion-v1,greedy,expert,oracle-fast,random",
        help="comma-separated strategy names and/or checkpoint paths",
    )
    parser.add_argument("--games", type=int, default=40, help="games per ordered pair per deck")
    parser.add_argument("--decks", type=str, default=",".join(DECKS))
    parser.add_argument(
        "--deck-matrix",
        action="store_true",
        help="play every ordered deck pairing (3x3: mirrors + cross-matchups) "
        "instead of mirrors only — matches how real playtests mix lists",
    )
    parser.add_argument("--seed", type=str, default="tournament")
    parser.add_argument("--tag", type=str, required=True)
    parser.add_argument("--max-steps", type=int, default=250)
    parser.add_argument(
        "--compare",
        type=str,
        default=None,
        help="previous tournament tag; prints per-strategy deltas",
    )
    args = parser.parse_args()

    strategies = [part.strip() for part in args.strategies.split(",") if part.strip()]
    decks = [part.strip() for part in args.decks.split(",") if part.strip()]
    # Deck combinations for each strategy pair: mirrors only, or the full
    # matrix so every strategy faces every deck piloted by every opponent.
    deck_combos = (
        [[x, y] for x in decks for y in decks]
        if args.deck_matrix
        else [[deck, deck] for deck in decks]
    )
    out_dir = Path("runs/tournaments") / args.tag
    out_dir.mkdir(parents=True, exist_ok=True)

    client = BridgeClient()
    client.ping()

    results: list[dict] = []
    started = time.time()
    for a in strategies:
        for b in strategies:
            if a == b:
                continue
            for deck_pair in deck_combos:
                label = f"{DECK_SHORT.get(deck_pair[0], deck_pair[0])}-vs-{DECK_SHORT.get(deck_pair[1], deck_pair[1])}"
                row = play_pair(
                    client,
                    a,
                    b,
                    deck_pair,
                    args.games,
                    f"{args.seed}:{a}:{b}:{label}",
                    args.max_steps,
                )
                row["deckPair"] = label
                results.append(row)
                print(
                    f"{a} vs {b} on {label}: "
                    f"{row['aWins']}-{row['bWins']}-{row['draws']} ({row['seconds']}s)",
                    flush=True,
                )
    total_seconds = time.time() - started

    # ── aggregate ────────────────────────────────────────────────────────
    scored: dict[str, dict] = {
        strategy: {"wins": 0, "games": 0, "draws": 0, "perDeck": {}, "vs": {}}
        for strategy in strategies
    }
    for row in results:
        games = max(row["games"], 1)
        a_rate = (row["aWins"] + 0.5 * row["draws"]) / games
        b_rate = (row["bWins"] + 0.5 * row["draws"]) / games
        deck_short = row.get("deckPair", row["deck"])
        for strategy, rate in ((row["a"], a_rate), (row["b"], b_rate)):
            entry = scored[strategy]
            entry["wins"] += row["aWins"] if strategy == row["a"] else row["bWins"]
            entry["draws"] += row["draws"]
            entry["games"] += games
            entry["perDeck"].setdefault(deck_short, []).append(rate)
            entry["vs"].setdefault(
                row["b"] if strategy == row["a"] else row["a"], []
            ).append(rate)
    leaderboard = []
    for strategy, entry in scored.items():
        overall = (
            entry["wins"] + 0.5 * entry["draws"]
        ) / max(entry["games"], 1)
        per_deck = {
            deck: sum(rates) / len(rates) for deck, rates in entry["perDeck"].items()
        }
        vs_field = {
            opponent: sum(rates) / len(rates) for opponent, rates in entry["vs"].items()
        }
        leaderboard.append(
            {
                "strategy": strategy,
                "overall": round(overall, 3),
                "games": entry["games"],
                "perDeck": {deck: round(rate, 3) for deck, rate in per_deck.items()},
                "vsField": {opponent: round(rate, 3) for opponent, rate in vs_field.items()},
            }
        )
    leaderboard.sort(key=lambda entry: entry["overall"], reverse=True)

    payload = {
        "tag": args.tag,
        "seedBase": args.seed,
        "gamesPerPairDeck": args.games,
        "decks": decks,
        "leaderboard": leaderboard,
        "results": results,
    }
    (out_dir / "results.json").write_text(json.dumps(payload, indent=2))

    lines = [
        f"# Tournament {args.tag}",
        "",
        f"{args.games} games per ordered pair per deck; seeds deterministic "
        f"(`{args.seed}:<a>:<b>:<deck>`).",
        "",
        "| rank | strategy | overall | " + " | ".join(DECK_SHORT.values()) + " |",
        "|---|---|---|" + "---|" * len(DECK_SHORT),
    ]
    for rank, entry in enumerate(leaderboard, 1):
        per_deck = " | ".join(
            f"{entry['perDeck'].get(deck, 'n/a'):.3f}" if deck in entry["perDeck"] else "n/a"
            for deck in DECK_SHORT.values()
        )
        lines.append(
            f"| {rank} | {entry['strategy']} | {entry['overall']:.3f} | {per_deck} |"
        )
    lines.append("")
    lines.append("## Head-to-head (row beats column, win rate)")
    header = "| " + " | ".join([""] + strategies) + " |"
    lines.append(header)
    lines.append("|" + "---|" * (len(strategies) + 1))
    by_pair = {(row["a"], row["b"]): row for row in results}
    for a in strategies:
        cells = [a]
        for b in strategies:
            if a == b:
                cells.append("—")
                continue
            row = by_pair.get((a, b))
            if row is None:
                # the mirrored matchup covers the other seat order
                row = by_pair.get((b, a))
                mirrored = dict(row)
                mirrored["a"], mirrored["b"] = row["b"], row["a"]
                mirrored["aWins"], mirrored["bWins"] = row["bWins"], row["aWins"]
                row = mirrored
            rate = row["aWins"] / max(row["games"], 1)
            cells.append(f"{rate:.2f}")
        lines.append("| " + " | ".join(cells) + " |")
    (out_dir / "leaderboard.md").write_text("\n".join(lines) + "\n")
    print("\n" + "\n".join(lines))
    print(f"\n{len(results)} matchups in {total_seconds:.0f}s -> {out_dir}")

    if args.compare:
        previous = json.loads((Path("runs/tournaments") / args.compare / "results.json").read_text())
        before = {entry["strategy"]: entry["overall"] for entry in previous["leaderboard"]}
        print(f"\n## Deltas vs {args.compare}")
        for entry in leaderboard:
            old = before.get(entry["strategy"])
            if old is None:
                print(f"  {entry['strategy']}: new ({entry['overall']:.3f})")
            else:
                delta = entry["overall"] - old
                marker = "▲" if delta > 0.02 else ("▼" if delta < -0.02 else "≈")
                print(f"  {entry['strategy']}: {old:.3f} -> {entry['overall']:.3f} ({marker} {delta:+.3f})")

    close_client()


if __name__ == "__main__":
    main()
