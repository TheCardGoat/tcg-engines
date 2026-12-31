import { cardistryScenario } from "../../../testing/cardistry-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fiveOfSpades } from "../../DTR/allies/five-of-spades.ts";
import { threeOfSpades } from "../../DTR/allies/three-of-spades.ts";
import { describe, it, expect } from "vitest";
import { chanceSevenOfSpades } from "./chance-seven-of-spades.ts";
import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers DKoSnhjX18-a1 */
describe("chanceSevenOfSpades — level discount", () => {
  proveLevelActivationDiscount({
    card: chanceSevenOfSpades,
    discount: 3,
    threshold: 1,
    classBonus: false,
    preparation: "ordinary",
  });
});

/** @covers DKoSnhjX18-a2 */
it("permanently empowers other controlled Suited allies and applies to subsequent arrivals", () => {
  const { game, p, q, object, stat, pay, source, activate, used } = cardistryScenario(
    chanceSevenOfSpades,
    "DKoSnhjX18-a2",
    7,
    { zones: { hand: [threeOfSpades] } },
  );
  const friends = p.cards(fiveOfSpades),
    foe = q.card(fiveOfSpades),
    other = p.card(woodlandSquirrels, { zone: "field" });
  const stats = (ref: typeof source) => [
    stat(ref, "power"),
    grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
      (k) => k.name === "vigor",
    ),
  ];
  expect(stats(friends[0]!)).toEqual([1, false]);
  activate();
  used();
  for (const ref of friends) expect(stats(ref)).toEqual([2, true]);
  expect(stats(source)).toEqual([3, false]);
  expect(stats(foe)).toEqual([1, false]);
  expect(stats(other)).toEqual([1, false]);
  p.activate(threeOfSpades, { reservePayment: pay(3) });
  passEffectsStack(game);
  advanceToMain(game, p.id, game.state.turn.number, true);
  expect(stats(p.card(threeOfSpades))).toEqual([3, true]);
  expect(stats(friends[1]!)).toEqual([2, true]);
});
