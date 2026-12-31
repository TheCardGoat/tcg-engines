"""Parallel bulk self-play generator: millions of Cyberpunk games.

Each worker process owns one bridge server (`bun src/serve.ts`) and issues
`bulkSelfPlay` requests — the engine plays whole games in-process, so the pipe
is crossed once per BATCH of games, not once per decision. Throughput scales
with worker count.

Usage (from python/, with the venv):
    ./.venv/bin/python bulk_run.py --games 100000 --workers 8
    ./.venv/bin/python bulk_run.py --games 10000 --workers 4 --trajectories out/
    ./.venv/bin/python bulk_run.py --games 50000 --greedy

Outputs aggregate standings to stdout; with --trajectories DIR, per-worker
JSONL files of per-step trajectories (seat, action, legal slots, quantized
observation) for offline training.
"""

from __future__ import annotations

import argparse
import json
import multiprocessing
import os
import time
from pathlib import Path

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

_WORKER_STATE: dict = {}


def _worker_init(
    seat_policies: list,
    max_steps: int,
    batch: int,
    trajectories_dir: str | None,
    policy_weights_path: str | None,
) -> None:
    from bridge_client import BridgeClient

    client = BridgeClient()
    client.ping()
    if policy_weights_path:
        from evaluation import load_checkpoint

        policy, _ = load_checkpoint(client, policy_weights_path)
        seat_policies = [policy, policy]
    pid = os.getpid()
    _WORKER_STATE["client"] = client
    _WORKER_STATE["pid"] = pid
    _WORKER_STATE["seat_policies"] = seat_policies
    _WORKER_STATE["max_steps"] = max_steps
    _WORKER_STATE["batch"] = batch
    _WORKER_STATE["trajectories_dir"] = trajectories_dir
    _WORKER_STATE["games"] = 0
    _WORKER_STATE["file"] = None
    if trajectories_dir:
        path = Path(trajectories_dir) / f"trajectories-{pid}.jsonl"
        path.parent.mkdir(parents=True, exist_ok=True)
        _WORKER_STATE["file"] = path.open("w")


def _worker_run_chunk(args: tuple[int, int]) -> dict:
    """Play `count` games starting at global index `first` (for seeding)."""
    first, count = args
    client: BridgeClient = _WORKER_STATE["client"]
    outcomes = []
    played = 0
    while played < count:
        batch = min(_WORKER_STATE["batch"], count - played)
        result = client.bulk_self_play(
            {
                "pairings": PAIRINGS,
                "games": batch,
                "seed": f"{first + played}",
                "maxSteps": _WORKER_STATE["max_steps"],
                "seatPolicies": _WORKER_STATE["seat_policies"],
                "trajectories": _WORKER_STATE["trajectories_dir"] is not None,
            }
        )
        summary = result["summary"]
        outcomes.append(summary)
        if _WORKER_STATE["trajectories_dir"] is not None:
            file = _WORKER_STATE["file"]
            for game_index, outcome in enumerate(result["outcomes"]):
                record = {
                    "game": first + played + game_index,
                    "pairing": (first + played + game_index) % len(PAIRINGS),
                    "returns": outcome["r"],
                    "steps": outcome["steps"],
                    "trajectory": outcome.get("trajectory", []),
                }
                file.write(json.dumps(record, separators=(",", ":")) + "\n")
        played += batch
        _WORKER_STATE["games"] += batch
    return {
        "worker": _WORKER_STATE["pid"],
        "played": played,
        "summaries": outcomes,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--games", type=int, default=100000)
    parser.add_argument("--workers", type=int, default=min(8, multiprocessing.cpu_count()))
    parser.add_argument("--batch", type=int, default=100, help="games per bridge request")
    parser.add_argument("--max-steps", type=int, default=400)
    parser.add_argument("--greedy", action="store_true", help="greedy vs greedy seats")
    parser.add_argument("--expert", action="store_true", help="tactical-expert vs random seats")
    parser.add_argument("--policy-weights", type=str, help="npz with a `weights` matrix for server-side linear self-play")
    parser.add_argument("--trajectories", type=str, help="directory for JSONL trajectory output")
    args = parser.parse_args()

    if args.greedy:
        seat_policies = ["greedy", "greedy"]
    elif args.expert:
        seat_policies = ["expert", "random"]
    else:
        # Linear weights upload per worker in the initializer — each worker
        # owns its own bridge server, so policy ids are per-process.
        seat_policies = ["random", "random"]

    started = time.time()
    chunk = max(args.batch, (args.games + args.workers - 1) // args.workers)
    chunks = []
    remaining = args.games
    next_index = 0
    while remaining > 0:
        take = min(chunk, remaining)
        chunks.append((next_index, take))
        next_index += take
        remaining -= take

    with multiprocessing.Pool(
        processes=args.workers,
        initializer=_worker_init,
        initargs=(seat_policies, args.max_steps, args.batch, args.trajectories, args.policy_weights),
    ) as pool:
        results = []
        for index, result in enumerate(pool.imap_unordered(_worker_run_chunk, chunks)):
            results.append(result)
            played = sum(r["played"] for r in results)
            elapsed = time.time() - started
            print(
                f"progress: {played}/{args.games} games, {played / elapsed:.0f} games/s "
                f"({elapsed:.0f}s elapsed)",
                flush=True,
            )

    elapsed = time.time() - started
    total = sum(r["played"] for r in results)
    p1_wins = sum(s["p1Wins"] for r in results for s in r["summaries"])
    p2_wins = sum(s["p2Wins"] for r in results for s in r["summaries"])
    draws = sum(s["draws"] for r in results for s in r["summaries"])
    steps = sum(s["avgSteps"] * s["games"] for r in results for s in r["summaries"])
    print(
        f"\nDone: {total} games in {elapsed:.0f}s -> {total / max(elapsed, 1e-9):.0f} games/s "
        f"({args.workers} workers)"
    )
    print(
        f"standings: p1 {p1_wins} / p2 {p2_wins} / draws {draws} "
        f"(seat-0 win rate {p1_wins / max(total, 1):.2f}, avg steps {steps / max(total, 1):.0f})"
    )

if __name__ == "__main__":
    main()
