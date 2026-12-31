import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { mobVantage } from "./mob-vantage.ts";
import { proveOpponentCountDiscount } from "../../../testing/opponent-count-discount.ts";

/** @covers bBI0TC54pV-a1 */
describe("mobVantage — opponent count discount", () => {
  proveOpponentCountDiscount(mobVantage, false);
});

/** @covers bBI0TC54pV-a2 */
for (const discounted of [true, false])
  it(`makes only its controller's champion distant and draws one into memory, discounted=${discounted}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(mobVantage, {
      reserve: 4,
      zones: { hand: [mobVantage], "main-deck": [blitzMage, giantTortoise] },
      opponent: { field: copies(discounted ? 2 : 1, giantTortoise), "main-deck": copies(2) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      [first, next] = p.zone("main-deck");
    activateFor(mobVantage, discounted ? 1 : 3);
    expect(object(hero).states.has("distant")).toBe(false);
    passEffectsStack(game);
    expect(object(hero).states.has("distant")).toBe(true);
    expect(object(foe).states.has("distant")).toBe(false);
    expect(object(first!).zone).toBe("memory");
    expect(object(next!).zone).toBe("main-deck");
    advanceToMain(game, q.id);
    expect(object(hero).states.has("distant")).toBe(false);
  });
