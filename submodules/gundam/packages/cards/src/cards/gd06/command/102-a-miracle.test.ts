import { visibleNumbers } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockBase,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { describeCommandBurst } from "../../../test-helpers/printed-play-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06AMiracle102 } from "./102-a-miracle.ts";

/** @behavioral-proof complete */
describe("A Miracle (GD06-102)", () => {
  describeCommandLimits(gd06AMiracle102, 3, 3, "action");
  describeCommandBurst(gd06AMiracle102);
  describe("【Action】If it is your opponent's turn and no enemy Units have attacked this turn, draw 2.", () => {
    it.each(["no attack", "in battle", "after battle", "own turn"] as const)(
      "checks the whole turn before drawing two (%s)",
      (moment) => {
        const own = moment === "own turn";
        const deck = Array.from({ length: 6 }, () => createMockUnit());
        const controller = {
          deck,
          hand: [gd06AMiracle102],
          resourceArea: activeResources(3),
          baseSection: [createMockBase({ hp: 9 })],
        };
        const other = { play: [createMockUnit({ ap: 2 })], deck: 6 };
        const game = GundamTestEngine.create(own ? controller : other, own ? other : controller);
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const play = own ? p : op;
        const attacker = p.getCardsInZone("battleArea")[0]!;
        if (moment === "in battle") {
          expectSuccess(p.enterBattle(attacker, "direct"));
          expectSuccess(op.passBlock());
        } else {
          if (moment === "after battle") restUnitsByAttackingDirectly(game, PLAYER_ONE, [attacker]);
          expectSuccess(p.passPhase());
          if (own) expectSuccess(op.passActionStep());
        }
        expectSuccess(play.playCommand(gd06AMiracle102));
        const count = moment === "no attack" ? 2 : 0;
        expect(visibleNumbers(play, "hand")).toEqual(
          count
            ? deck
                .slice(-count)
                .reverse()
                .map((c) => c.cardNumber)
            : [],
        );
        expect(play.getCardsInZone("deck")).toHaveLength(6 - count);
      },
    );
  });
});
