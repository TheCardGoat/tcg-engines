import { attackScenario } from "../../../testing/attack-scenario.ts";
import {
  answerDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { strikingTides } from "./striking-tides.ts";
import { it, expect } from "vitest";

/** @covers qrxQGA1pc6-a1 */
for (const branch of ["accept", "decline", "other"])
  it(`wakes Mordred for a banished Floating Memory card after a hit, ${branch}`, () => {
    const { game, p, attack, hero, object } = attackScenario(strikingTides, 3, {
      name: branch === "other" ? "Jin" : "Mordred",
      zones: { graveyard: [reclaim, reclaim, giantTortoise] },
    });
    attack();
    expect(object(hero).states.has("rested")).toBe(true);
    const card = p.cards(reclaim)[0]!;
    if (branch !== "other") {
      advanceCombatToTrigger(game, "qrxQGA1pc6-a1");
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", branch === "accept");
      if (branch === "accept") {
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [p.card(giantTortoise).objectId]),
        ).toThrow();
        answerDecision(game, "resolve-effect-choice", [card.objectId]);
      }
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).states.has("rested")).toBe(branch !== "accept");
    expect(object(card).zone).toBe(branch === "accept" ? "banishment" : "graveyard");
  });
