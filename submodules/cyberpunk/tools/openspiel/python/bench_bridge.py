"""Benchmark the Cyberpunk bridge's game-generation paths.

Modes:
  rl-env  — open_spiel.python.rl_environment loop with uniform actions
            (what train_reinforce.py uses; 4-ish pipe round trips per decision
            before obs caching, 2 after).
  step    — direct bridge loop using the batched `step` op (one round trip
            per decision).
  bulk    — `bulkSelfPlay`: whole games played server-side, one request per
            batch (the million-game path; use bulk_run.py for multiprocessing).

Usage (from python/, with the venv):
    ./.venv/bin/python bench_bridge.py --games 60
    ./.venv/bin/python bench_bridge.py --modes step,bulk --games 200
"""

from __future__ import annotations

import argparse
import random
import time

import cyberpunk_bots_game  # noqa: F401 - registers cyberpunk_bots
from bridge_client import BridgeClient
from cyberpunk_bots_game import close_client, create_game

DECK_A = "openspiel-4y2r-smasher-tempo"
DECK_B = "openspiel-4b2g-towerfall-control"

ALL_MODES = ["rl-env", "step", "bulk"]


def bench_rl_env(games: int, seed: int) -> tuple[int, float]:
    from open_spiel.python import rl_environment

    env = rl_environment.Environment(create_game(DECK_A, DECK_B, seed=str(seed)))
    rng = random.Random(seed)
    started = time.time()
    played = 0
    while played < games:
        time_step = env.reset()
        while not time_step.last():
            player = time_step.observations["current_player"]
            if player not in (0, 1):
                break
            legal = time_step.observations["legal_actions"][player]
            if not legal:
                break
            time_step = env.step([rng.choice(legal)])
        played += 1
    return played, time.time() - started


def bench_step(games: int, seed: int, client: BridgeClient) -> tuple[int, float]:
    client.ping()
    rng = random.Random(seed)
    started = time.time()
    played = 0
    while played < games:
        session = client.next_session()
        client.create(session, decks=[DECK_A, DECK_B], seed=f"{seed}:{played}", max_steps=400)
        terminal = False
        while not terminal:
            actor = client.actor(session)
            if actor["terminal"] or actor["actor"] is None:
                break
            legal = client.legal(session, actor["actor"])
            if not legal:
                break
            applied = client.step(session, rng.choice(legal)["slot"])
            terminal = applied["terminal"]
        client.drop(session)
        played += 1
    return played, time.time() - started


def bench_bulk(games: int, seed: int, client: BridgeClient, batch: int = 50) -> tuple[int, float]:
    client.ping()
    started = time.time()
    played = 0
    while played < games:
        take = min(batch, games - played)
        client.bulk_self_play(
            {
                "decks": [DECK_A, DECK_B],
                "games": take,
                "seed": f"{seed}:{played}",
                "maxSteps": 400,
            }
        )
        played += take
    return played, time.time() - started


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--games", type=int, default=60)
    parser.add_argument("--modes", type=str, default=",".join(ALL_MODES))
    parser.add_argument("--seed", type=int, default=20261110)
    args = parser.parse_args()

    modes = [mode.strip() for mode in args.modes.split(",") if mode.strip()]
    client = BridgeClient()
    print(f"benchmarking {args.games} games per mode on {DECK_A} vs {DECK_B}:")
    for mode in modes:
        try:
            if mode == "rl-env":
                played, elapsed = bench_rl_env(args.games, args.seed)
            elif mode == "step":
                played, elapsed = bench_step(args.games, args.seed, client)
            elif mode == "bulk":
                played, elapsed = bench_bulk(args.games, args.seed, client)
            else:
                print(f"  unknown mode {mode}")
                continue
            print(
                f"  {mode:8s}: {played} games in {elapsed:.1f}s -> "
                f"{played / elapsed:6.1f} games/s ({elapsed / played * 1000:.0f} ms/game)"
            )
        except Exception as error:  # noqa: BLE001 - report and continue
            print(f"  {mode:8s}: FAILED ({error})")
    client.close()
    close_client()


if __name__ == "__main__":
    main()
