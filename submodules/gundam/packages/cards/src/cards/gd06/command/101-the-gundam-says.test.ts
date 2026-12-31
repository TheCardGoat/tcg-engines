import { visibleNumbers, drawFixture } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06TheGundamSays101 } from "./101-the-gundam-says.ts";

/** @behavioral-proof complete */
describe("The Gundam Says (GD06-101)", () => {
  describeCommandLimits(gd06TheGundamSays101, 6, 2, "both");
  describe("【Burst】Choose 1 enemy Unit with 5 or less HP. Return it to its owner's hand.", () => {
    function burst() {
      const game = GundamTestEngine.create(
        {
          play: [
            createMockUnit({ ap: 2, hp: 3 }),
            { card: createMockUnit({ hp: 6 }), damage: 1, exhausted: true },
            createMockUnit({ hp: 6 }),
          ],
        },
        { shieldArea: [gd06TheGundamSays101], deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("battleArea"),
        deck = op.deckCount();
      restUnitsByAttackingDirectly(game, PLAYER_ONE, [ids[0]!]);
      return { p, op, ids, deck };
    }
    it.each([0, 1])("selects enemy %i on Burst without drawing", (i) => {
      const { p, op, ids, deck } = burst();
      answerOptional(op, true);
      chooseSingleTarget(op, p, ids.slice(0, 2), ids[i]!, [ids[2]!]);
      expect(p.getHand()).toEqual([ids[i]]);
      expect(op.getHand()).toEqual([]);
      expect(op.deckCount()).toBe(deck);
      expect(op.getCardZone(gd06TheGundamSays101)).toBe(`trash:${PLAYER_TWO}`);
    });
    it("leaves all Units in play when the Burst is declined", () => {
      const { p, op, ids } = burst();
      answerOptional(op, false);
      expect(p.getCardsInZone("battleArea")).toEqual(ids);
      expect(op.getCardZone(gd06TheGundamSays101)).toBe(`trash:${PLAYER_TWO}`);
    });
  });
  describe("【Main】/【Action】Choose 1 enemy Unit with 5 or less HP. Return it to its owner's hand. Then, if a friendly (Alphacide) Link Unit is in play, draw 1.", () => {
    it.each([
      [true, true, false],
      [true, true, true],
      [true, false, true],
      [false, true, false],
    ] as const)(
      "returns one enemy and draws only with a friendly Alphacide Link Unit (trait %s, link %s, Action %s)",
      (trait, linked, action) => {
        const ally = createMockUnit({
          traits: trait ? ["alphacide"] : ["zeon"],
          linkCondition: "[Nyaan]",
        });
        const pilot = createMockPilot({
          name: linked ? "Nyaan" : "Other Pilot",
          level: 0,
          cost: 0,
        });
        const { next, deck } = drawFixture(4);
        const game = GundamTestEngine.create(
          {
            hand: [gd06TheGundamSays101, pilot],
            resourceArea: [...activeResources(2), ...restedResources(4)],
            play: [ally],
            deck,
          },
          {
            play: [
              createMockUnit({ hp: 5 }),
              { card: createMockUnit({ hp: 6 }), damage: 2, exhausted: true },
              createMockUnit({ hp: 6 }),
            ],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea");
        expectSuccess(p.assignPilot(pilot, ally));
        if (action) {
          expectSuccess(p.passPhase());
          expectSuccess(op.passActionStep());
        }
        expectSuccess(p.playCommand(gd06TheGundamSays101));
        const target = ids[action ? 1 : 0]!;
        expect(p.deckCount()).toBe(4);
        chooseSingleTarget(p, op, ids.slice(0, 2), target, [
          ids[2]!,
          p.getCardsInZone("battleArea")[0]!,
        ]);
        expect(op.getHand()).toEqual([target]);
        expect(visibleNumbers(p, "hand")).toEqual(trait && linked ? [next.cardNumber] : []);
        expect(p.deckCount()).toBe(trait && linked ? 3 : 4);
      },
    );
  });
});
