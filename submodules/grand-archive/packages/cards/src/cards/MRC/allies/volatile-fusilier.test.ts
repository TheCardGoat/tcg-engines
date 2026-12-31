import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { volatileFusilier } from "./volatile-fusilier.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers m3n9yvn1uo-a1 */
describe("Volatile Fusilier Ranged", () => {
  proveRangedAlly({ card: volatileFusilier, power: 1, ranged: 2, classBonus: false });
});

/** @covers m3n9yvn1uo-a2 */
for (const branch of ["accept", "decline", "no class"])
  it(`only becomes distant after the optional four damage with Class Bonus, ${branch}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(volatileFusilier, {
      reserve: 2,
      matching: branch !== "no class",
      zones: { hand: [volatileFusilier] },
      opponent: { "main-deck": copies(2) },
    });
    const hero = p.zone("field")[0]!,
      ally = p.card(volatileFusilier);
    activateFor(ally, 1);
    passEffectsStack(game);
    expect(object(ally).states.has("distant")).toBe(false);
    if (branch !== "no class") {
      answerDecision(game, "resolve-optional-effect", branch === "accept");
      passEffectsStack(game);
    }
    expect(object(hero).damage).toBe(branch === "accept" ? 4 : 0);
    expect(object(ally).states.has("distant")).toBe(branch === "accept");
    advanceToMain(game, q.id);
    expect(object(ally).states.has("distant")).toBe(false);
  });
