import { powercellScenario } from "../../../testing/powercell-scenario.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { chargedGunslinger } from "./charged-gunslinger.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers svdv3zb9p4-a1 */
describe("Charged Gunslinger Ranged", () => {
  proveRangedAlly({ card: chargedGunslinger, power: 1, ranged: 2, classBonus: false });
});

/** @covers svdv3zb9p4-a2 */
for (const branch of ["Fire", "Water", "no class"])
  it(`draws before discarding and checks the actual discarded element, ${branch}`, () => {
    const { game, p, q, object, source, generate, spend } = powercellScenario(chargedGunslinger, {
      matching: branch !== "no class",
      hand: [blitzMage, giantTortoise],
    });
    const fire = p.card(blitzMage),
      water = p.card(giantTortoise),
      top = p.zone("main-deck")[0]!;
    generate();
    spend();
    passEffectsStack(game);
    if (branch !== "no class") {
      expect(object(top).zone).toBe("hand");
      expect(object(source).states.has("distant")).toBe(false);
      expect(() => answerDecision(game, "resolve-effect-choice", [source.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [(branch === "Fire" ? fire : water).objectId]);
      passEffectsStack(game);
    }
    expect(object(top).zone).toBe(branch === "no class" ? "main-deck" : "hand");
    expect(object(fire).zone).toBe(branch === "Fire" ? "graveyard" : "hand");
    expect(object(water).zone).toBe(branch === "Water" ? "graveyard" : "hand");
    expect(object(source).states.has("distant")).toBe(branch === "Fire");
    advanceToMain(game, q.id);
    expect(object(source).states.has("distant")).toBe(false);
  });
