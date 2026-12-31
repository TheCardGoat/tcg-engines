import { advanceToMain, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { poisedBowman } from "./poised-bowman.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers wkz77mbyj0-a1 */
describe("Poised Bowman Ranged", () => {
  proveRangedAlly({ card: poisedBowman, power: 1, ranged: 3, classBonus: false });
});

/** @covers wkz77mbyj0-a2 */
it("wakes with Vigor on the turn it enters but stays rested on its next end phase", () => {
  const { p, q, game, object, pay } = cardScenario(poisedBowman, {
    reserve: 3,
    zones: { hand: [poisedBowman], "main-deck": copies(4) },
    opponent: { "main-deck": copies(4) },
  });
  const ally = p.card(poisedBowman),
    foe = q.zone("field")[0]!;
  const vigor = () =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(ally)).some(
      (k) => k.name === "vigor",
    );
  p.activate(ally, { reservePayment: pay(3) });
  passEffectsStack(game);
  for (const first of [true, false]) {
    if (!first) advanceToMain(game, p.id, game.state.turn.number);
    expect(vigor()).toBe(first);
    p.declareAttack(ally, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(ally).states.has("rested")).toBe(true);
    advanceToPhase(game, p.id, "end");
    passEffectsStack(game);
    expect(object(ally).states.has("rested")).toBe(!first);
  }
});
