import { describe, expect, it } from "vitest";
import { eightOfHearts } from "./eight-of-hearts.ts";
import { proveCardistry, proveCardistryDrawReentry } from "../../../testing/cardistry.ts";
/** @covers YGz8gN8M69-a2 */
describe("eight-of-hearts — Cardistry", () =>
  proveCardistry({
    card: eightOfHearts,
    abilityId: "YGz8gN8M69-a2",
    sourceCost: 8,
    cost: 8,
    drawCount: 2,
    result: "draw-hand",
  }));

/** @covers YGz8gN8M69-a2 */
describe("eight-of-hearts — instance tracking", () =>
  proveCardistryDrawReentry(eightOfHearts, "YGz8gN8M69-a2", 8, 2, false));

import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { twoOfHearts } from "../../DTR/allies/two-of-hearts.ts";
import { fiveOfSpades } from "../../DTR/allies/five-of-spades.ts";
import { fourOfDiamonds } from "./four-of-diamonds.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers YGz8gN8M69-a1 */
describe("Eight of Hearts — sacrifice contribution", () => {
  function fixture() {
    const champion = createClassBonusTestChampion(eightOfHearts, false, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          hand: [eightOfHearts, ...Array.from({ length: 9 }, () => woodlandSquirrels)],
          field: [twoOfHearts, twoOfHearts, fourOfDiamonds, fiveOfSpades, woodlandSquirrels],
          graveyard: [twoOfHearts],
        },
      },
      playerTwo: { champion, zones: { field: [twoOfHearts] } },
    });
    const p = game.player("player-one");
    const source = p.card(eightOfHearts);
    const payment = (amount: number) =>
      p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, amount)
        .map(({ objectId }) => ({ kind: "card" as const, cardId: objectId }));
    const contribution = (ids: readonly (typeof source.objectId)[]) => [
      {
        ruleId: `static:${source.objectId}:YGz8gN8M69-a1:0`,
        costSelections: [ids],
      },
    ];
    return { game, p, source, payment, contribution };
  }
  for (const count of [0, 1, 2]) {
    it(`pays three reserve per eligible sacrificed ally (${count} allies), including the cost-four boundary`, () => {
      const { game, p, source, payment, contribution } = fixture();
      const selected = [p.card(fourOfDiamonds), p.cards(twoOfHearts, { zone: "field" })[0]!]
        .slice(0, count)
        .map(({ objectId }) => objectId);
      const amount = 8 - 3 * count;
      const declarations = count ? { paymentContributions: contribution(selected) } : {};
      const before = structuredClone(game.state);
      for (const incorrect of [amount - 1, amount + 1]) {
        expect(() =>
          p.activate(source, { ...declarations, reservePayment: payment(incorrect) }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activate(source, { ...declarations, reservePayment: payment(amount) });
      expect(p.zone("memory")).toHaveLength(amount);
      for (const id of selected) expect(game.state.objects[id]!.zone).toBe("graveyard");
      expect(game.state.objects[p.card(fiveOfSpades).objectId]!.zone).toBe("field");
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.zone).toBe("field");
    });
  }
  it("rejects non-Suited, cost-five, opposing, off-field, duplicate and more-than-two sacrifices atomically", () => {
    const { game, p, source, payment, contribution } = fixture();
    const own = p.cards(twoOfHearts, { zone: "field" }).map(({ objectId }) => objectId);
    const invalid = [
      [p.card(woodlandSquirrels, { zone: "field" }).objectId],
      [p.card(fiveOfSpades).objectId],
      [game.player("player-two").card(twoOfHearts).objectId],
      [p.card(twoOfHearts, { zone: "graveyard" }).objectId],
      [own[0]!, own[0]!],
      [...own, p.card(fourOfDiamonds).objectId],
    ];
    const before = structuredClone(game.state);
    for (const ids of invalid) {
      expect(() =>
        p.activate(source, {
          paymentContributions: contribution(ids),
          reservePayment: payment(Math.max(0, 8 - ids.length * 3)),
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
});
