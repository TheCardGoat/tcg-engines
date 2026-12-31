import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import {
  createRepeatAttacker,
  resolveUnitBattle,
} from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describeBaseShield } from "../../../test-helpers/base-behavior-test-helpers.ts";
import { gd06Gwaden128 } from "./128-gwaden.ts";

/** @behavioral-proof complete */
describe("Gwaden (GD06-128)", () => {
  describePlayLimits(gd06Gwaden128, 3, 1);
  describeBaseShield(gd06Gwaden128);
  describe("【Activate･Main】Rest this Base：Choose 1 friendly (Zeon) Unit. During this turn, when it receives enemy battle damage, reduce it by 1.", () => {
    function setup() {
      const zeon = () => createMockUnit({ traits: ["zeon"], ap: 2, hp: 6 });
      const game = GundamTestEngine.create(
        {
          baseSection: [gd06Gwaden128],
          play: [zeon(), createRepeatAttacker("zeon"), createMockUnit({ traits: ["neo zeon"] })],
          deck: 5,
        },
        {
          play: [{ card: createMockUnit({ traits: ["zeon"], ap: 3, hp: 6 }), exhausted: true }],
          deck: 5,
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const [first, second, other] = p.getCardsInZone("battleArea");
      const foe = op.getCardsInZone("battleArea")[0]!;
      expectSuccess(p.activateAbility(gd06Gwaden128, 0));
      chooseSingleTarget(p, op, [first!, second!], second!, [other!, foe]);
      expect(p.isExhausted(gd06Gwaden128)).toBe(true);
      expectFailure(p.activateAbility(gd06Gwaden128, 0), "CARD_EXHAUSTED");
      return { game, p, first: first!, second: second!, foe };
    }
    it("Q548 reduces 3 enemy battle damage to 2 on the selected Zeon Unit only", () => {
      const { game, p, first, second, foe } = setup();
      resolveUnitBattle(game, PLAYER_ONE, first, foe);
      resolveUnitBattle(game, PLAYER_ONE, second, foe);
      expect(p.getDamage(first)).toBe(3);
      expect(p.getDamage(second)).toBe(2);
    });

    it("reduces both battles by 1 when the target attacks twice this turn", () => {
      const { game, p, second, foe } = setup();
      resolveUnitBattle(game, PLAYER_ONE, second, foe);
      expect(p.getDamage(second)).toBe(2);
      expectSuccess(p.activateAbility(second, 0));
      resolveUnitBattle(game, PLAYER_ONE, second, foe);
      expect(p.getDamage(second)).toBe(4);
    });
    it("expires before the opponent attacks", () => {
      const { game, p, second, foe } = setup();
      resolveUnitBattle(game, PLAYER_ONE, second, foe);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      resolveUnitBattle(game, PLAYER_TWO, foe, second);
      expect(p.getDamage(second)).toBe(5);
    });
  });
});
