import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { breathsColoratura } from "./breaths-coloratura.ts";

/** @covers 1ybdJi1VN5-a1 */
describe("Breath's Coloratura Fast Activation", () => {
  proveClassBonusFastActivation(breathsColoratura, "none");
});

/** @covers 1ybdJi1VN5-a2 */
it("buffs current Humans once and modifies each later Human entry during the turn", () => {
  const { game, p, q, object, pay } = cardScenario(breathsColoratura, {
    reserve: 13,
    zones: {
      field: [blitzMage, giantTortoise],
      hand: [breathsColoratura, ...copies(3, blitzMage)],
      "main-deck": copies(6),
    },
    opponent: { field: [blitzMage], "main-deck": copies(5) },
  });
  const original = p.card(blitzMage, { zone: "field" }),
    later = p.cards(blitzMage, { zone: "hand" });
  p.activate(breathsColoratura, { reservePayment: pay(3) });
  passEffectsStack(game);
  const buffs = (unit: typeof original) => object(unit).counters.buff ?? 0;
  expect(buffs(original)).toBe(1);
  expect(buffs(q.card(blitzMage))).toBe(0);
  expect(buffs(p.card(giantTortoise))).toBe(0);
  for (const unit of later.slice(0, 2)) {
    p.activate(unit, { reservePayment: pay(3) });
    resolveEntryTop(game);
    expect(game.state.stack).toHaveLength(0);
    expect(buffs(unit)).toBe(1);
  }
  const animal = p.cards(woodlandSquirrels, { zone: "hand" })[0]!;
  p.activate(animal);
  passEffectsStack(game);
  expect(buffs(animal)).toBe(0);
  advanceToMain(game, p.id, game.state.turn.number);
  p.activate(later[2]!, { reservePayment: pay(3) });
  passEffectsStack(game);
  expect(buffs(later[2]!)).toBe(0);
  expect(buffs(original)).toBe(1);
});
