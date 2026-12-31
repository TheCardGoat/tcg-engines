import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aeneanScorchingComet } from "../../PRD/actions/aenean-scorching-comet.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { tempestuousConviction } from "./tempestuous-conviction.ts";

/** @covers 6Rb25k7OjY-a2 */
describe("Tempestuous Conviction — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: tempestuousConviction, discount: 2 });
});

/** @covers 6Rb25k7OjY-a3 */
for (const matching of [true, false])
  for (const amount of [4, 5, 6])
    for (const hero of [true, false])
      it(`grants Spellshroud and checks our remaining influence, class=${matching}, influence=${amount}, champion=${hero}`, () => {
        const cost = matching ? 2 : 4;
        const { game, p, q, object, pay } = cardScenario(tempestuousConviction, {
          matching,
          reserve: amount,
          zones: {
            hand: [tempestuousConviction],
            field: [giantTortoise, trainingSword],
            "main-deck": copies(4),
          },
          opponent: { hand: [aeneanScorchingComet, ...copies(2)], "main-deck": copies(4) },
        });
        const target = hero ? p.zone("field")[0]! : p.card(giantTortoise),
          top = p.zone("main-deck")[0]!;
        const protectedUnit = () =>
          grandArchiveObjectActiveKeywords(game.program, game.state, object(target)).some(
            (k) => k.name === "spellshroud",
          );
        expect(() =>
          p.activate(tempestuousConviction, {
            targets: { "target-1": [p.card(trainingSword).objectId] },
            reservePayment: pay(cost),
          }),
        ).toThrow();
        p.activate(tempestuousConviction, {
          targets: { "target-1": [target.objectId] },
          reservePayment: pay(cost),
        });
        passEffectsStack(game);
        expect(protectedUnit()).toBe(true);
        expect(object(top).zone).toBe(amount <= 5 ? "memory" : "main-deck");
        const strike = () =>
          q.activate(aeneanScorchingComet, {
            targets: { "target-1": [target.objectId] },
            reservePayment: q
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((card) => ({ kind: "card", cardId: card.objectId })),
          });
        p.pass();
        const before = game.state;
        expect(() => strike()).toThrow();
        expect(game.state).toEqual(before);
        advanceToMain(game, q.id);
        expect(protectedUnit()).toBe(false);
        strike();
        passEffectsStack(game);
        expect(game.markedDamage(target.objectId)).toBe(2);
      });
