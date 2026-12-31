#!/usr/bin/env python3
"""End-to-end sanity checks for the Riftbound OpenSpiel bridge.

Covers: server startup, a complete random-vs-first duel through raw bridge
ops, clone determinism, hidden-information hygiene, and the registered
pyspiel game through rl_environment. Exits non-zero on the first failure.

    .venv/bin/python selftest.py
"""

from __future__ import annotations

import random
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from tcg_riftbound_openspiel import bridge as bridge_mod

FAILURES: list[str] = []


def check(name: str, condition: bool, detail: str = "") -> None:
    mark = "PASS" if condition else "FAIL"
    print(f"[{mark}] {name}" + (f" — {detail}" if detail else ""), flush=True)
    if not condition:
        FAILURES.append(name)


def raw_duel(bridge: bridge_mod.Bridge) -> dict:
    session = uuid.uuid4().hex[:12]
    created = bridge.create(session, {"seed": 17})
    check("bridge create reports resolved setup", created["firstPlayer"] in ("p1", "p2"))
    steps = 0
    max_legal = 0
    actor_path: list[str] = []
    while steps < 800:
        actor = bridge.actor(session)
        if actor["terminal"]:
            break
        legal = bridge.legal(session)
        entries = legal["legal"]
        max_legal = max(max_legal, len(entries))
        if not entries:
            check("non-terminal states always have legal actions", False, f"step {steps}")
            break
        # first-slot policy with occasional random pick
        entry = entries[steps % 3 % len(entries)]
        applied = bridge.apply(session, entry["slot"])
        actor_path.append(applied["actor"] or "done")
        if applied["terminal"]:
            returns = applied["returns"]
            check(
                "terminal returns are zero-sum and ±1",
                sum(returns) == 0 and all(abs(value) <= 1 for value in returns),
                str(returns),
            )
            return {"steps": steps + 1, "maxLegal": max_legal, "returns": returns}
        steps += 1
    check("duel reached a terminal state", False, f"steps={steps}")
    return {"steps": steps, "maxLegal": max_legal, "returns": [0.0, 0.0]}


def clone_check(bridge: bridge_mod.Bridge) -> None:
    original = uuid.uuid4().hex[:12]
    bridge.create(original, {"seed": 4242})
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
    # Walk both forward; their futures must stay identical.
    while True:
        left = bridge.legal(original)["legal"]
        right = bridge.legal(copy)["legal"]
        if not left or not right:
            break
        bridge.apply(original, left[0]["slot"])
        applied = bridge.apply(copy, right[0]["slot"])
    left_actor = bridge.actor(original)
    right_actor = bridge.actor(copy)
    check(
        "cloned sessions reach the same terminal state",
        left_actor["terminal"] == right_actor["terminal"]
        and left_actor["actor"] == right_actor["actor"],
    )


def privacy_check(bridge: bridge_mod.Bridge) -> None:
    import json

    decks = {
        "legend": "ogs-023-024",
        "champion": "ogs-007-024",
        "main": (["ogn-154-298", "ogn-136-298", "ogn-137-298", "ogn-142-298", "ogn-210-298", "ogn-215-298"] * 2)[:8],
        "runes": ["ogn-126-298", "ogn-214-298", "ogn-126-298", "ogn-214-298"],
        "battlefields": ["ogn-294-298", "ogn-295-298"],
    }
    mirror = dict(decks)
    mirror["main"] = ["ogn-136-298", "ogn-137-298", "ogn-142-298", "ogn-210-298", "ogn-215-298", "ogn-219-298", "ogn-136-298", "ogn-137-298"]
    session = uuid.uuid4().hex[:12]
    bridge.create(session, {"decks": [decks, mirror], "test": True, "seed": 5})
    view_p1 = json.dumps(bridge.obs(session, "p1"))
    view_p2 = json.dumps(bridge.obs(session, "p2"))
    # What p1 actually holds right now (initial 4-card hand is a shuffle slice).
    hand_p1 = {card["cardId"] for card in bridge.view(session, "p1")["view"]["players"]["p1"]["hand"]}
    hand_p2 = {card["cardId"] for card in bridge.view(session, "p2")["view"]["players"]["p2"]["hand"]}
    p2_only_in_hand = hand_p2 - hand_p1
    check(
        "p1 observation leaks no p2 hand identities",
        all(card_id not in view_p1 for card_id in p2_only_in_hand),
        str(p2_only_in_hand),
    )
    check(
        "p2 observation leaks no p1 hand identities",
        all(card_id not in view_p2 for card_id in (hand_p1 - hand_p2)),
    )
    check(
        "p1 observation includes own hand identity",
        bool(hand_p1) and all(card_id in view_p1 for card_id in hand_p1),
        str(hand_p1),
    )
    bridge.drop(session)


def pyspiel_check() -> None:
    import numpy as np
    import pyspiel

    import tcg_riftbound_openspiel  # noqa: F401

    game = pyspiel.load_game("tcg_riftbound", {"decks": "gorica-akali", "seed": 77})
    check("game registers with expected type flags", game.get_type().information == pyspiel.GameType.Information.IMPERFECT_INFORMATION)
    check("observation size is declared", game.observation_tensor_size() == 125, str(game.observation_tensor_size()))
    state = game.new_initial_state()
    check("initial state has an acting player", state.current_player() in (0, 1))
    legal = state.legal_actions(state.current_player())
    check("legal actions are non-empty and within the action space",
          bool(legal) and max(legal) < game.num_distinct_actions(), f"{len(legal)} actions")
    tensor = state.observation_tensor(state.current_player())
    check("observation tensor has declared shape", tensor.shape == (game.observation_tensor_size(),))
    string = state.observation_string(state.current_player())
    check("observation string is populated", "turn=" in string)
    state.apply_action(legal[0])
    check("apply_action advances the game", state.move_number() == 1)

    # Full rl_environment episode with random policies.
    from open_spiel.python import rl_environment

    env = rl_environment.Environment(game)
    rng = random.Random(3)
    time_step = env.reset()
    steps = 0
    while not time_step.last() and steps < 800:
        current = time_step.observations["current_player"]
        actions = time_step.observations["legal_actions"][current]
        time_step = env.step([rng.choice(actions)])
        steps += 1
    check("rl_environment episode terminates", time_step.last(), f"steps={steps}")
    check("episode rewards are zero-sum",
          abs(sum(time_step.rewards)) < 1e-9, str(time_step.rewards))

    # Clone determinism through pyspiel.
    mid = game.new_initial_state()
    for _ in range(10):
        if mid.is_terminal():
            break
        actor = mid.current_player()
        mid.apply_action(mid.legal_actions(actor)[0])
    twin = mid.clone()
    check("pyspiel clone yields identical legal actions",
          mid.legal_actions(mid.current_player()) == twin.legal_actions(twin.current_player()))
    check("pyspiel clone tensor equality",
          np.allclose(mid.observation_tensor(0), twin.observation_tensor(0)))


def main() -> None:
    bridge = bridge_mod.Bridge().start()
    ping = bridge.ping()
    check("server ping", ping.get("version") == "1")
    info = bridge.info()
    check("server info exposes defaults", bool(info["defaultDecks"]), ",".join(info["defaultDecks"]))

    duel = raw_duel(bridge)
    print(f"    duel: steps={duel['steps']} maxLegal={duel['maxLegal']} returns={duel['returns']}")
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
