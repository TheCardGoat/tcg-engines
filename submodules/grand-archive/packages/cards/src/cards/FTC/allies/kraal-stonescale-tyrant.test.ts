import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { rootsOfTomorrow } from "../../RDO/actions/roots-of-tomorrow.ts";
import { describe, it, expect } from "vitest";
import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { kraalStonescaleTyrant } from "./kraal-stonescale-tyrant.ts";

/** @covers 572j3oda2h-a2 */
describe("Kraal, Stonescale Tyrant — printed keywords", () => {
  proveKeywordGroup({
    card: kraalStonescaleTyrant,
    directField: true,
    keywords: [
      {
        name: "intercept",
      },
      {
        name: "spellshroud",
      },
      {
        name: "true-sight",
      },
      {
        name: "vigor",
      },
    ],
  });
});

/** @covers 572j3oda2h-a1 */
/** @covers 572j3oda2h-a3 */
for (const matching of [true, false])
  for (const available of [1, 2, 3])
    it(`pays exactly two preserved cards, then preserves the top two on class attack, class=${matching}, preserved=${available}`, () => {
      const { game, p, q, object, pay } = cardScenario(kraalStonescaleTyrant, {
        matching,
        reserve: 9,
        zones: {
          hand: [kraalStonescaleTyrant, ...copies(available, rootsOfTomorrow)],
          "material-deck": [trainingSword],
          "main-deck": copies(10, giantTortoise),
        },
      });
      for (const spell of p.cards(rootsOfTomorrow)) {
        p.activate(spell, { reservePayment: pay(1) });
        passEffectsStack(game);
      }
      const cards = p.cards(giantTortoise, { zone: "material-deck" });
      expect(cards).toHaveLength(available);
      for (const card of cards) expect(object(card).states.has("preserved")).toBe(true);
      const use = (chosen: typeof cards, n = 5) =>
        p.activate(kraalStonescaleTyrant, {
          reservePayment: pay(n),
          costSelections: [chosen.map((c) => c.objectId)],
        });
      for (const invalid of [
        [],
        [cards[0]!],
        [cards[0]!, cards[0]!],
        [cards[0]!, p.card(trainingSword)],
        ...(available === 3 ? [cards] : []),
      ]) {
        const before = game.state;
        expect(() => use(invalid)).toThrow();
        expect(game.state).toEqual(before);
      }
      if (available < 2) return;
      const selected = cards.slice(-2);
      expect(() => use(selected, 4)).toThrow();
      use(selected);
      for (const card of selected) expect(object(card).zone).toBe("banishment");
      expect(object(p.card(trainingSword)).zone).toBe("material-deck");
      passEffectsStack(game);
      const top = p.zone("main-deck").slice(0, 3);
      p.declareAttack(p.card(kraalStonescaleTyrant), q.zone("field")[0]!);
      game.resolveCombatWithoutRetaliation();
      for (const [index, entry] of top.entries()) {
        const moved = matching && index < 2;
        expect(object(entry).zone).toBe(moved ? "material-deck" : "main-deck");
        expect(object(entry).states.has("preserved")).toBe(moved);
      }
      expect(p.cards(giantTortoise, { zone: "material-deck" })).toHaveLength(
        available - 2 + (matching ? 2 : 0),
      );
    });
