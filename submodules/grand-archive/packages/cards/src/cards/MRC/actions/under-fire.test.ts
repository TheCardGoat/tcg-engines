import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { underFire } from "./under-fire.ts";

/** @covers 5sw9f8uqrp-a1 */
describe("Under Fire — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: underFire, discount: 1 });
});

/** @covers 5sw9f8uqrp-a2 */
for (const accept of [true, false])
  it(`makes the champion distant before offering four damage for temporary Stealth, accept=${accept}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(underFire, {
      reserve: 3,
      zones: { hand: [underFire] },
      opponent: { "main-deck": copies(2) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    const stealth = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(hero)).some(
        (k) => k.name === "stealth",
      );
    activateFor(underFire, 2);
    passEffectsStack(game);
    expect(object(hero).states.has("distant")).toBe(true);
    expect(object(hero).damage).toBe(0);
    expect(stealth()).toBe(false);
    answerDecision(game, "resolve-optional-effect", accept);
    passEffectsStack(game);
    expect(stealth()).toBe(accept);
    expect(object(hero).damage).toBe(accept ? 4 : 0);
    expect(object(foe).damage).toBe(0);
    advanceToMain(game, q.id);
    expect(stealth()).toBe(false);
    expect(object(hero).states.has("distant")).toBe(false);
  });
