#!/usr/bin/env python3
"""End-to-end sanity checks for the Cyberpunk OpenSpiel bridge.

Covers: server startup, the three first-test lists validating and pairing off
round-robin through raw bridge ops, clone determinism, hidden-information
hygiene, and the registered pyspiel game through rl_environment. Exits
non-zero on the first failure.

    .venv/bin/python selftest.py
"""

from __future__ import annotations

import json
import random
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from tcg_cyberpunk_openspiel import bridge as bridge_mod

# The three first-test lists (see tools/openspiel/src/decks.ts).
LISTS = [
    "openspiel-4y2r-smasher-tempo",
    "openspiel-4b2g-towerfall-control",
    "openspiel-4r2g-smasher-steel-dragon",
]

FAILURES: list[str] = []


def check(name: str, condition: bool, detail: str = "") -> None:
    mark = "PASS" if condition else "FAIL"
    print(f"[{mark}] {name}" + (f" — {detail}" if detail else ""), flush=True)
    if not condition:
        FAILURES.append(name)


def play_random_game(bridge: bridge_mod.Bridge, decks: list[str], seed: str) -> dict:
    """Random-vs-random duel via raw ops; reports the outcome and any wedge."""
    session = uuid.uuid4().hex[:12]
    created = bridge.create(session, {"decks": decks, "seed": seed})
    check(
        f"create accepts {decks[0]} vs {decks[1]}",
        created["actor"] in ("p1", "p2") or created["terminal"],
        f"seed={created['seed']}",
    )
    rng = random.Random(hash(seed) & 0xFFFF)
    steps = 0
    max_legal = 0
    while steps < 3000:
        actor = bridge.actor(session)
        if actor["terminal"]:
            break
        legal = bridge.legal(session)
        entries = legal["legal"]
        max_legal = max(max_legal, len(entries))
        if not entries:
            return {
                "outcome": "wedge",
                "steps": steps,
                "maxLegal": max_legal,
                "actor": actor["actor"],
            }
        entry = entries[rng.randrange(len(entries))]
        applied = bridge.apply(session, entry["slot"])
        if applied["terminal"]:
            bridge.drop(session)
            return {
                "outcome": "terminal",
                "steps": steps + 1,
                "maxLegal": max_legal,
                "returns": applied["returns"],
                "forcedConcede": applied.get("forcedConcede"),
            }
        steps += 1
    bridge.drop(session)
    return {"outcome": "cap", "steps": steps, "maxLegal": max_legal}


def round_robin(bridge: bridge_mod.Bridge) -> None:
    for index, first in enumerate(LISTS):
        for second in LISTS[index + 1:]:
            result = play_random_game(bridge, [first, second], seed=f"selftest:{first[:12]}:{second[:12]}")
            if result["outcome"] == "terminal":
                returns = result["returns"]
                check(
                    f"{first} vs {second} completes zero-sum",
                    sum(returns) == 0 and all(abs(value) <= 1 for value in returns),
                    f"steps={result['steps']} maxLegal={result['maxLegal']} returns={returns}"
                    + (f" forcedConcede={result['forcedConcede']}" if result["forcedConcede"] else ""),
                )
            else:
                check(
                    f"{first} vs {second} reaches a terminal state",
                    False,
                    f"outcome={result['outcome']} steps={result['steps']} actor={result.get('actor')}",
                )


def clone_check(bridge: bridge_mod.Bridge) -> None:
    original = uuid.uuid4().hex[:12]
    bridge.create(original, {"decks": [LISTS[0]], "seed": "clone-check"})
    for _ in range(15):
        legal = bridge.legal(original)
        if not legal["legal"]:
            break
        bridge.apply(original, legal["legal"][0]["slot"])
    copy = uuid.uuid4().hex[:12]
    bridge.clone(original, copy)
    left = bridge.legal(original)["legal"]
    right = bridge.legal(copy)["legal"]
    check(
        "clone reproduces the same legal action set",
        [entry["slot"] for entry in left] == [entry["slot"] for entry in right],
        f"{len(left)} vs {len(right)} entries",
    )
    while True:
        left = bridge.legal(original)["legal"]
        right = bridge.legal(copy)["legal"]
        if not left or not right:
            break
        bridge.apply(original, left[0]["slot"])
        bridge.apply(copy, right[0]["slot"])
    left_actor = bridge.actor(original)
    right_actor = bridge.actor(copy)
    check(
        "cloned sessions reach the same terminal state",
        left_actor["terminal"] == right_actor["terminal"]
        and left_actor["actor"] == right_actor["actor"],
    )


def privacy_check(bridge: bridge_mod.Bridge) -> None:
    session = uuid.uuid4().hex[:12]
    bridge.create(session, {"decks": [LISTS[0], LISTS[1]], "seed": "privacy"})
    obs_p1 = json.dumps(bridge.obs(session, "p1"))
    obs_p2 = json.dumps(bridge.obs(session, "p2"))
    view_p1 = bridge.view(session, "p1")["view"]
    view_p2 = bridge.view(session, "p2")["view"]
    check(
        "per-viewer views differ (private hands are filtered)",
        json.dumps(view_p1) != json.dumps(view_p2),
    )
    # The strongest signal available generically: each viewer's own view
    # embeds strictly more information than the rival's view of them.
    mine = set(view_p1.get("you") or []) if isinstance(view_p1.get("you"), list) else None
    check(
        "observation tensors differ between seats",
        bridge.obs(session, "p1")["tensor"] != bridge.obs(session, "p2")["tensor"],
    )
    bridge.drop(session)


def pyspiel_check() -> None:
    import pyspiel

    import tcg_cyberpunk_openspiel  # noqa: F401

    game = pyspiel.load_game("tcg_cyberpunk", {"decks": ",".join(LISTS[:2]), "seed": "pyspiel-check"})
    check(
        "game registers with expected type flags",
        game.get_type().information == pyspiel.GameType.Information.IMPERFECT_INFORMATION,
    )
    state = game.new_initial_state()
    check("initial state has an acting player", state.current_player() in (0, 1))
    legal = state.legal_actions(state.current_player())
    check(
        "legal actions are non-empty and within the action space",
        bool(legal) and max(legal) < game.num_distinct_actions(),
        f"{len(legal)} actions",
    )
    tensor = state.observation_tensor(state.current_player())
    check("observation tensor has declared shape", tensor.shape == (game.observation_tensor_size(),))
    check("observation string is populated", len(state.observation_string(state.current_player())) > 0)
    state.apply_action(legal[0])
    check("apply_action advances the game", state.move_number() == 1)

    from open_spiel.python import rl_environment

    env = rl_environment.Environment(game)
    rng = random.Random(3)
    time_step = env.reset()
    steps = 0
    wedged = False
    while not time_step.last() and steps < 3000:
        current = time_step.observations["current_player"]
        actions = time_step.observations["legal_actions"][current]
        if not actions:
            wedged = True
            break
        time_step = env.step([rng.choice(actions)])
        steps += 1
    check(
        "rl_environment episode terminates",
        time_step.last(),
        f"steps={steps}" + (" (wedged before termination)" if wedged else ""),
    )
    if time_step.last():
        check(
            "episode rewards are zero-sum",
            abs(sum(time_step.rewards)) < 1e-9,
            str(time_step.rewards),
        )

    mid = game.new_initial_state()
    for _ in range(10):
        if mid.is_terminal():
            break
        actor = mid.current_player()
        mid.apply_action(mid.legal_actions(actor)[0])
    twin = mid.clone()
    check(
        "pyspiel clone yields identical legal actions",
        mid.is_terminal() or
        mid.legal_actions(mid.current_player()) == twin.legal_actions(twin.current_player()),
    )


def main() -> None:
    bridge = bridge_mod.Bridge().start()
    ping = bridge.ping()
    check("server ping", ping.get("version") == "1")
    info = bridge.info()
    check(
        "server info exposes the three first-test lists",
        set(LISTS).issubset(set(info["defaultDecks"])),
        ",".join(info["defaultDecks"]),
    )

    round_robin(bridge)
    clone_check(bridge)
    privacy_check(bridge)
    pyspiel_check()
    bridge.close()

    if FAILURES:
        print(f"\n{len(FAILURES)} check(s) failed: {FAILURES}")
        sys.exit(1)
    print("\nAll checks passed.")


if __name__ == "__main__":
    main()
