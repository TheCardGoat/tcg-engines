#!/usr/bin/env python3
"""Distill the engine's expert policy into a trainable checkpoint.

Generation: the server's tactical expert plays BOTH seats (bulk path), so
every step of every game carries a teacher label. Training: supervised
cross-entropy on the legal-slot softmax — which is exactly
`reinforce_update(advantage=1.0)` on teacher moves — applied to an MLP
warm-started from the champion, so the checkpoint starts at champion
strength and moves toward expert behavior.

Every round is gated: the candidate plays vs greedy and vs random (both
seat orders); it only becomes the new `best.npz` if its composite ladder
score (0.5 vs-random + 0.5 vs-greedy) holds or improves.

    ./.venv/bin/python distill_expert.py \
        --init-weights runs/campaign-4/checkpoints/best.npz \
        --hidden 146 --rounds 6 --games-per-round 1200 \
        --lr 0.05 --out runs/distill-1
"""

from __future__ import annotations

import argparse
import base64
import json
import multiprocessing
import time
from pathlib import Path

import numpy as np

from bridge_client import BridgeClient
from cyberpunk_bots_game import close_client
from action_encoding import checkpoint_action_encoding_version
from policy_temperature import checkpoint_mulligan_temperature, checkpoint_ordinary_action_temperature

DECK_A = "openspiel-4y2r-smasher-tempo"
DECK_B = "openspiel-4b2g-towerfall-control"
DECK_C = "openspiel-4r2g-smasher-steel-dragon"
PAIRINGS = [
    [DECK_A, DECK_B],
    [DECK_B, DECK_C],
    [DECK_C, DECK_A],
    [DECK_B, DECK_A],
    [DECK_C, DECK_B],
    [DECK_A, DECK_C],
]


def score(entry: dict) -> float:
    games = max(entry["games"], 1)
    return entry["wins"] / games + 0.5 * entry["draws"] / games


_WORKER: dict = {}


def _worker_init(max_steps: int) -> None:
    from bridge_client import BridgeClient

    client = BridgeClient()
    client.ping()
    _WORKER["client"] = client
    _WORKER["max_steps"] = max_steps


def _generate_chunk(task: dict) -> dict:
    """Worker: play one teacher-labeled generation slice."""
    client = _WORKER["client"]
    result = client.bulk_self_play(
        {
            "pairings": PAIRINGS,
            "games": task["games"],
            "seed": task["seed"],
            "maxSteps": _WORKER["max_steps"],
            "seatPolicies": task["seat_policies"],
            "trajectories": True,
        }
    )
    return {
        "outcomes": result["outcomes"],
        # Seat index whose steps carry teacher labels (both when teacher vs
        # teacher; None never happens with the current mixes).
        "teacherSeat": task["teacher_seat"],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--init-weights", type=str, required=True)
    parser.add_argument("--hidden", type=int, default=146)
    parser.add_argument("--rounds", type=int, default=5)
    parser.add_argument("--games-per-round", type=int, default=1200)
    parser.add_argument("--batch-steps", type=int, default=15000)
    parser.add_argument("--epochs-per-round", type=int, default=2)
    parser.add_argument("--lr", type=float, default=0.05)
    parser.add_argument("--clip", type=float, default=0.5)
    parser.add_argument("--eval-games", type=int, default=120)
    parser.add_argument(
        "--teacher",
        type=str,
        default="expert",
        choices=["expert", "greedy", "oracle-choombattler", "oracle-fast"],
    )
    parser.add_argument("--seed", type=str, default="distill")
    parser.add_argument(
        "--workers", type=int, default=max(1, multiprocessing.cpu_count() - 4)
    )
    parser.add_argument("--out", type=str, default="runs/distill-1")
    args = parser.parse_args()

    from train_reinforce import MLPPolicy

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    saved = np.load(args.init_weights)
    if checkpoint_ordinary_action_temperature(saved) != 1.0:
        raise ValueError("expert distillation does not support an ordinary-action temperature")
    if checkpoint_mulligan_temperature(saved) != 1.0:
        raise ValueError("expert distillation does not support a mulligan temperature")
    if checkpoint_action_encoding_version(saved) != 1:
        raise ValueError("expert distillation currently emits legacy action labels; use an encoding-v1 initializer")
    source_hidden = int(saved["hidden"]) if "hidden" in saved else 0
    obs_size = int(saved["obs_size"])

    policy = MLPPolicy(obs_size=obs_size, num_actions=65536, hidden=args.hidden, seed=1, lr=args.lr)
    if source_hidden == 0:
        policy.warm_start_linear(saved["weights"].astype(np.float32))
    elif source_hidden == args.hidden:
        policy.weights = saved["weights"].astype(np.float32)
    else:
        raise SystemExit(f"checkpoint hidden={source_hidden} incompatible with --hidden {args.hidden}")

    client = BridgeClient()
    client.ping()

    def upload(weights: np.ndarray) -> str:
        return client.load_policy(weights, obs_size, hidden=policy.hidden, compress=True)

    workers = max(1, args.workers)

    def evaluate(weights: np.ndarray, tag: str) -> tuple[float, float, dict]:
        candidate_id = upload(weights)
        vs_random = {"wins": 0, "draws": 0, "games": 0}
        vs_greedy = {"wins": 0, "draws": 0, "games": 0}
        for pass_index, seat_policies in enumerate(
            [
                [{"linear": candidate_id}, "random"],
                ["random", {"linear": candidate_id}],
            ]
        ):
            result = client.bulk_self_play(
                {
                    "pairings": PAIRINGS,
                    "games": args.eval_games,
                    "seed": f"{args.seed}:evalrand:{tag}:{pass_index}",
                    "maxSteps": 250,
                    "seatPolicies": seat_policies,
                    "trajectories": False,
                }
            )
            summary = result["summary"]
            wins = summary["p1Wins"] if pass_index == 0 else summary["p2Wins"]
            vs_random["wins"] += wins
            vs_random["draws"] += summary["draws"]
            vs_random["games"] += summary["games"]
        for pass_index, seat_policies in enumerate(
            [
                [{"linear": candidate_id}, "greedy"],
                ["greedy", {"linear": candidate_id}],
            ]
        ):
            result = client.bulk_self_play(
                {
                    "pairings": PAIRINGS,
                    "games": args.eval_games,
                    "seed": f"{args.seed}:evalgreedy:{tag}:{pass_index}",
                    "maxSteps": 250,
                    "seatPolicies": seat_policies,
                    "trajectories": False,
                }
            )
            summary = result["summary"]
            wins = summary["p1Wins"] if pass_index == 0 else summary["p2Wins"]
            vs_greedy["wins"] += wins
            vs_greedy["draws"] += summary["draws"]
            vs_greedy["games"] += summary["games"]
        vs_oracle = {"wins": 0, "draws": 0, "games": 0}
        for pass_index, seat_policies in enumerate(
            [
                [{"linear": candidate_id}, "oracle-fast"],
                ["oracle-fast", {"linear": candidate_id}],
            ]
        ):
            result = client.bulk_self_play(
                {
                    "pairings": PAIRINGS,
                    "games": args.eval_games // 2,
                    "seed": f"{args.seed}:evaloracle:{tag}:{pass_index}",
                    "maxSteps": 250,
                    "seatPolicies": seat_policies,
                    "trajectories": False,
                }
            )
            summary = result["summary"]
            wins = summary["p1Wins"] if pass_index == 0 else summary["p2Wins"]
            vs_oracle["wins"] += wins
            vs_oracle["draws"] += summary["draws"]
            vs_oracle["games"] += summary["games"]
        # The tuned oracle is the strongest fixed opponent and carries the
        # most gate weight; farming random must not mask a regression here.
        composite = 0.3 * score(vs_random) + 0.2 * score(vs_greedy) + 0.5 * score(vs_oracle)
        return composite, score(vs_random), vs_greedy

    best_composite: float | None = None
    best_path = out_dir / "best.npz"

    generation_pool = multiprocessing.Pool(
        processes=args.workers, initializer=_worker_init, initargs=(250,)
    )
    for round_index in range(1, args.rounds + 1):
        round_started = time.time()
        # Mix: a third of the games are expert-vs-expert (every step labeled);
        # the rest pair the teacher with the free "random" policy (teacher seat
        # steps labeled), trading label density for ~2x generation speed.
        per_worker = max(4, args.games_per_round // args.workers)
        expert_expert_games = max(4, per_worker // 3)
        teacher_first_games = per_worker - expert_expert_games
        tasks = []
        for chunk in range(args.workers):
            if chunk % 3 == 0:
                seat_policies = [args.teacher, args.teacher]
                games = expert_expert_games
                teacher_seat = None  # both seats are the teacher
            else:
                seat_policies = (
                    [args.teacher, "random"] if chunk % 2 else ["random", args.teacher]
                )
                games = teacher_first_games
                teacher_seat = 0 if chunk % 2 else 1
            tasks.append(
                {
                    "games": games,
                    "seed": f"{args.seed}:gen:{round_index}:{chunk}",
                    "seat_policies": seat_policies,
                    "teacher_seat": teacher_seat,
                }
            )
        generation = []
        for chunk_result in generation_pool.map(_generate_chunk, tasks):
            teacher_seat = chunk_result["teacherSeat"]
            for outcome in chunk_result["outcomes"]:
                if teacher_seat is None:
                    generation.append(outcome)  # teacher vs teacher: label both seats
                else:
                    # Keep only the teacher seat's steps; the other seat is a
                    # random filler whose moves must NOT become labels.
                    filtered_steps = [
                        step for step in outcome.get("trajectory", []) if step["p"] == teacher_seat
                    ]
                    if filtered_steps:
                        filtered = dict(outcome)
                        filtered["trajectory"] = filtered_steps
                        generation.append(filtered)
        teacher_steps = sum(len(outcome.get("trajectory", [])) for outcome in generation)
        gen_seconds = time.time() - round_started

        # Supervised pass: teacher labels; cross-entropy on the legal-slot
        # softmax is reinforce_update(advantage=1.0).
        train_started = time.time()
        rng = np.random.default_rng(round_index)
        batches: list[list[tuple[np.ndarray, np.ndarray, int]]] = [[]]
        for outcome in generation:
            for step in outcome.get("trajectory", []):
                raw = base64.b64decode(step["o"])
                observation = np.frombuffer(raw, dtype=np.uint8).astype(np.float32) / 255.0
                legal = np.asarray(step["l"], dtype=np.int64)
                batches[-1].append((observation, legal, int(step["a"])))
                if len(batches[-1]) >= args.batch_steps:
                    batches.append([])
        if not batches[-1]:
            batches.pop()
        train_steps = 0
        max_delta = 0.0
        for batch in batches:
            for _ in range(args.epochs_per_round):
                order = rng.permutation(len(batch))
                max_delta = policy.reinforce_update(
                    [batch[i] for i in order], 1.0, clip=args.clip
                )
                train_steps += len(batch)
        train_seconds = time.time() - train_started

        composite, vs_random_rate, vs_greedy = evaluate(policy.weights, str(round_index))
        promoted = best_composite is None or composite >= best_composite
        if promoted:
            best_composite = composite
            np.savez_compressed(
                best_path, weights=policy.weights, obs_size=obs_size, hidden=policy.hidden
            )
        summary = {
            "round": round_index,
            "games": args.games_per_round,
            "teacherSteps": teacher_steps,
            "trainSteps": train_steps,
            "gen_s": round(gen_seconds, 1),
            "train_s": round(train_seconds, 1),
            "vs_random": round(vs_random_rate, 3),
            "vs_greedy": round(score(vs_greedy), 3),
            "composite": round(composite, 3),
            "promoted": promoted,
            "best_composite": round(best_composite, 3) if best_composite is not None else None,
            "max_delta": round(max_delta, 3),
        }
        (out_dir / "distill_log.jsonl").open("a").write(json.dumps(summary) + "\n")
        print(
            f"round {round_index}: {teacher_steps} teacher steps | vs random {vs_random_rate:.2f} "
            f"| vs greedy {score(vs_greedy):.2f} | composite {composite:.3f} "
            f"| promoted={promoted} | best={best_composite:.3f} "
            f"(gen {summary['gen_s']}s, train {summary['train_s']}s)",
            flush=True,
        )

    generation_pool.close()
    close_client()
    print(f"best checkpoint: {best_path} (composite {best_composite:.3f})")


if __name__ == "__main__":
    main()
