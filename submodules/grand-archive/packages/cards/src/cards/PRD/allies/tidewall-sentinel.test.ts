import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { tidewallSentinel } from "./tidewall-sentinel.ts";
import { it, expect } from "vitest";

/** @covers ncod1l0Oby-a2 */
for (const mode of ["missing", "pay", "decline"])
  it(`requires actual banishment before drawing and granting Bulwark, ${mode}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(tidewallSentinel, {
      reserve: 4,
      zones: {
        hand: [tidewallSentinel],
        graveyard: [giantTortoise, ...copies(mode === "missing" ? 0 : 2, reclaim)],
        "main-deck": copies(2),
      },
      opponent: { graveyard: [reclaim], field: [giantTortoise], "main-deck": copies(2) },
    });
    const ally = p.card(tidewallSentinel),
      top = p.zone("main-deck")[0]!,
      eligible = p.cards(reclaim),
      paid = mode === "pay";
    activateFor(tidewallSentinel, 3);
    passEffectsStack(game);
    if (mode !== "missing" || currentDecision(game)) {
      answerDecision(game, "resolve-optional-effect", mode !== "decline");
      passEffectsStack(game);
    }
    if (paid) {
      const before = game.state;
      for (const invalid of [p.card(giantTortoise), q.card(reclaim)])
        expect(() => answerDecision(game, "resolve-effect-choice", [invalid.objectId])).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(game, "resolve-effect-choice", [eligible[1]!.objectId]);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(top).zone).toBe(paid ? "hand" : "main-deck");
    expect(object(ally).counters.bulwark ?? 0).toBe(paid ? 1 : 0);
    for (const [index, card] of eligible.entries())
      expect(object(card).zone).toBe(paid && index === 1 ? "banishment" : "graveyard");
    advanceToMain(game, q.id);
    q.declareAttack(giantTortoise, ally);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(ally.objectId)).toBe(paid ? 0 : 1);
    expect(object(ally).counters.bulwark ?? 0).toBe(0);
  });
