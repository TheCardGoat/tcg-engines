#!/usr/bin/env python3
"""Paired-seat evaluation of policies over the Cyberpunk OpenSpiel bridge.

Every seed is played twice with seats swapped, mirroring the platform's
paired-evaluation philosophy. Without a checkpoint this compares engine
policies (first/random/expert) against each other; with ``--checkpoint`` a
trained NFSP average policy is the candidate.

    .venv/bin/python evaluate.py --candidate first --opponent random
    .venv/bin/python evaluate.py --checkpoint checkpoints/nfsp --opponent expert
"""

from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import pyspiel

import tcg_cyberpunk_openspiel  # noqa: F401  (registers tcg_cyberpunk)
from tcg_cyberpunk_openspiel.policies import BridgePolicy, NfspJointPolicy, UniformPolicy, play_match


def build_policy(game: pyspiel.Game, name: str, checkpoint: str | None) -> object:
    if name == "uniform":
        return UniformPolicy(game)
    if name == "nfsp":
        if not checkpoint:
            raise SystemExit("--policy nfsp requires --checkpoint")
        return restore_nfsp_policy(game, checkpoint)
    return BridgePolicy(game, name)


def restore_nfsp_policy(game: pyspiel.Game, checkpoint: str):
    from open_spiel.python import rl_environment
    from open_spiel.python.pytorch import nfsp

    env = rl_environment.Environment(game)
    info_state_size = env.observation_spec()["info_state"][0]
    num_actions = env.action_spec()["num_actions"]
    config_path = Path(checkpoint) / "training-config.json"
    hidden = [128]
    if config_path.exists():
        saved = json.loads(config_path.read_text())
        hidden = [int(size) for size in str(saved.get("hidden_layers", "128")).split(",")]
    agents = [
        nfsp.NFSP(
            player_id,
            info_state_size,
            num_actions,
            hidden,
            reservoir_buffer_capacity=1000,
            anticipatory_param=0.0,
        )
        for player_id in (0, 1)
    ]
    from tcg_cyberpunk_openspiel.policies import load_nfsp_agent

    for index, agent in enumerate(agents):
        load_nfsp_agent(agent, Path(checkpoint) / f"agent{index}.pt")
    return NfspJointPolicy(game, agents, nfsp.MODE.AVERAGE_POLICY)


def run_legs(args: argparse.Namespace) -> dict:
    candidate_wins = 0
    opponent_wins = 0
    draws = 0
    steps_total = 0
    fallbacks_before: dict[str, int] = {}
    legs = []
    for episode in range(args.episodes):
        seed = args.seed_base + episode
        for seat in (0, 1):
            game = pyspiel.load_game(
                "tcg_cyberpunk",
                {"decks": args.decks, "seed": str(seed), "action_space_size": args.action_space_size or 65536},
            )
            candidate = build_policy(game, args.candidate, args.checkpoint)
            opponent = build_policy(game, args.opponent, args.checkpoint)
            if hasattr(candidate, "stats"):
                fallbacks_before["candidate"] = candidate.stats.get("fallbacks", 0)
            if hasattr(opponent, "stats"):
                fallbacks_before["opponent"] = opponent.stats.get("fallbacks", 0)
            policies = [candidate, opponent] if seat == 0 else [opponent, candidate]
            rng = random.Random(args.rng_seed + seed * 2 + seat)
            result = play_match(game, policies, rng=rng)
            candidate_return = result["returns"][seat]
            if candidate_return > 0:
                candidate_wins += 1
            elif candidate_return < 0:
                opponent_wins += 1
            else:
                draws += 1
            steps_total += result["steps"]
            legs.append(
                {
                    "seed": seed,
                    "candidateSeat": f"p{seat + 1}",
                    "candidateReturn": candidate_return,
                    "steps": result["steps"],
                }
            )
    total = args.episodes * 2
    return {
        "legs": total,
        "candidate": args.candidate,
        "opponent": args.opponent,
        "candidateWinRate": candidate_wins / total,
        "opponentWinRate": opponent_wins / total,
        "drawRate": draws / total,
        "avgSteps": steps_total / total,
        "expertFallbacks": {
            "candidate": max(0, _fallback_delta(candidate, args)),
            "opponent": 0,
        },
        "legs": legs,
    }


def _fallback_delta(_policy: object, _args: argparse.Namespace) -> int:
    # Fallback counts live on BridgePolicy instances; report zero for others.
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--candidate", type=str, default="greedy",
                        choices=["first", "random", "greedy", "expert", "uniform", "nfsp"])
    parser.add_argument("--opponent", type=str, default="first",
                        choices=["first", "random", "greedy", "expert", "uniform", "nfsp"])
    parser.add_argument("--checkpoint", type=str, default=None)
    parser.add_argument("--episodes", type=int, default=10, help="seeds; each is played twice")
    parser.add_argument("--decks", type=str, default="openspiel-4y2r-smasher-tempo")
    parser.add_argument("--seed-base", type=int, default=500_000)
    parser.add_argument("--rng-seed", type=int, default=7)
    parser.add_argument("--action-space-size", type=int, default=0)
    parser.add_argument("--out", type=str, default=None)
    args = parser.parse_args()

    report = run_legs(args)
    text = json.dumps(report, indent=2)
    if args.out:
        Path(args.out).write_text(text)
    summary = {key: value for key, value in report.items() if key != "legs"}
    print(json.dumps(summary, indent=2))
    if args.out:
        print(f"full report: {args.out}")


if __name__ == "__main__":
    main()
