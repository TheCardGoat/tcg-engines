import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { rousingSlime } from "./rousing-slime.ts";
import { it, expect } from "vitest";

/** @covers kEZ2aOZKji-a1 */
for (const mode of ["wake", "decline", "off-class", "removed"])
  it(`may rest itself to wake another friendly Slime at resolution, ${mode}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(rousingSlime, {
      level: 3,
      matching: mode !== "off-class",
      reserve: 5,
      zones: { hand: [rousingSlime, reclaim], field: [stormSlime, giantTortoise] },
      opponent: { field: [stormSlime] },
    });
    const source = p.card(rousingSlime),
      ally = p.card(stormSlime),
      foe = q.zone("field")[0]!;
    p.declareAttack(ally, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(ally).states.has("rested")).toBe(true);
    activateFor(rousingSlime, 3);
    resolveEntryTop(game);
    if (mode === "removed")
      p.activate(reclaim, { reservePayment: pay(2), targets: { "target-1": [source.objectId] } });
    passEffectsStack(game);
    if (mode === "decline" || mode === "wake")
      answerDecision(game, "resolve-optional-effect", mode === "wake");
    if (mode === "wake") {
      expect(object(source).states.has("rested")).toBe(true);
      const choose = (ref: typeof ally) =>
        answerDecision(game, "resolve-effect-choice", [ref.objectId]);
      for (const bad of [source, p.card(giantTortoise), q.card(stormSlime)])
        expect(() => choose(bad)).toThrow();
      choose(ally);
    }
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(object(ally).states.has("rested")).toBe(mode !== "wake");
    expect(object(source).states.has("rested")).toBe(mode === "wake");
    if (mode === "wake") {
      p.declareAttack(ally, foe);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(6);
    }
  });
