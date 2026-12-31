"""Cross-check: OpenSpiel-trained policy vs the engine's expert oracles.

Plays games through the openspiel bridge where
- the POLICY seat acts with the trained linear-softmax weights
  (greedy: argmax over legal slots of weights[legal] @ obs), and
- the EXPERT seat asks the bridge's suggest op ("oracle" = shipped expert
  oracle, "oracle-choombattler" = the Choombattler-tuned variant, "greedy",
  "tactical" via "expert").

Usage (from python/, with the venv):
    ./.venv/bin/python policy_vs_expert.py --weights ../runs/campaign-3/checkpoints/best.npz \
        --expert oracle --games 40
    ./.venv/bin/python policy_vs_expert.py --expert oracle-choombattler --oracle-head-to-head
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np

import cyberpunk_bots_game as cbg
from cyberpunk_bots_game import close_client, client as game_client
from evaluation import read_checkpoint

DECK_A = "openspiel-4y2r-smasher-tempo"
DECK_B = "openspiel-4b2g-towerfall-control"
DECK_C = "openspiel-4r2g-smasher-steel-dragon"
PAIRINGS = [(DECK_A, DECK_B), (DECK_B, DECK_C), (DECK_C, DECK_A)]


def load_weights(path: str) -> np.ndarray:
    weights, metadata = read_checkpoint(path)
    if metadata["ordinary_action_temperature"] != 1.0:
        raise ValueError("legacy per-action evaluation does not support an ordinary-action temperature")
    if metadata["mulligan_temperature"] != 1.0:
        raise ValueError("legacy per-action evaluation does not support a mulligan temperature")
    if metadata["action_encoding_version"] != 1 or metadata["hidden"]:
        raise ValueError("per-action OpenSpiel evaluation supports only legacy linear policies; use eval_ladder.py")
    return weights


def policy_action(weights: np.ndarray, observation, legal: list[int]) -> int:
    rows = weights[legal]
    scores = rows @ observation.astype(np.float32)
    return int(legal[int(np.argmax(scores))])


def suggest_action(client: BridgeClient, session: str, policy: str) -> int:
    return int(client.suggest(session, policy)["slot"])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weights", type=str, help="trained linear policy npz (omit for expert-vs-expert modes)")
    parser.add_argument("--expert", type=str, default="oracle-choombattler")
    parser.add_argument("--other-expert", type=str, default="oracle", help="expert-vs-expert mode second seat")
    parser.add_argument("--head-to-head", action="store_true", help="expert vs other-expert instead of policy seat")
    parser.add_argument("--games", type=int, default=30)
    parser.add_argument("--seed", type=int, default=90210)
    parser.add_argument("--max-steps", type=int, default=400)
    args = parser.parse_args()

    # Use the game module's own bridge client so suggest calls reach the same
    # server process that owns the pyspiel game sessions.
    client = game_client()
    weights = load_weights(args.weights) if args.weights else None

    stats = {"policyOrFirst": {"wins": 0, "games": 0, "turns": 0}, "expert": {"wins": 0, "games": 0, "turns": 0}}
    for game_index in range(args.games):
        deck_a, deck_b = PAIRINGS[game_index % len(PAIRINGS)]
        game = cbg.create_game(deck_a, deck_b, seed=f"{args.seed}:{game_index}", max_steps=args.max_steps)
        state = game.new_initial_state()
        # Even games: policy/pfirst seat = p1. Odd games: swapped.
        first_seat = 0 if game_index % 2 == 0 else 1
        steps = 0
        while not state.is_terminal():
            seat = state.current_player()
            if seat not in (0, 1):
                break
            legal = state.legal_actions(seat)
            if not legal:
                break
            session = state._session
            if args.head_to_head:
                expert = args.expert if seat == first_seat else args.other_expert
                action = suggest_action(client, session, expert)
            elif seat == first_seat and weights is not None:
                observation = state.observation_tensor(seat)
                action = policy_action(weights, observation, legal)
            elif weights is None:
                action = suggest_action(client, session, args.other_expert)
            else:
                action = suggest_action(client, session, args.expert)
            state.apply_action(action)
            steps += 1
        returns = state.returns()
        first_seat_win = returns[first_seat] > 0 or (returns[first_seat] == 0 and returns[1 - first_seat] < 0)
        winner_key = "policyOrFirst" if first_seat_win else "expert"
        stats[winner_key]["wins"] += 1
        stats[winner_key]["games"] += 1
        stats[winner_key]["turns"] += log_turns(state)
        label = "policy" if weights is not None else args.other_expert
        print(
            f"game {game_index + 1}: {label}(seat {first_seat}) vs {args.expert if weights is not None else args.expert}"
            f" | winner={winner_key} steps={steps} returns={tuple(state.returns())}",
            flush=True,
        )

    first_label = "policy" if weights is not None else args.other_expert
    first = stats["policyOrFirst"]
    second = stats["expert"]
    print(
        f"\n{first_label}: {first['wins']}W/{first['games'] - first['wins']}L"
        f" | {args.expert}: {second['wins']}W/{second['games'] - second['wins']}L"
        f" | avg turns {(first['turns'] + second['turns']) / max(first['games'], 1):.0f}"
    )
    (Path("/tmp") / "policy-vs-expert-summary.json").write_text(
        json.dumps({"first": first, "expert": second, "expertPolicy": args.expert})
    )
    close_client()


def log_turns(state) -> int:
    return getattr(state, "_turn", 0)


if __name__ == "__main__":
    main()
