import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06UnsanctionedOrdnance113 } from "./113-unsanctioned-ordnance.ts";

/** @behavioral-proof complete */
describe("Unsanctioned Ordnance (GD06-113)", () => {
  describeCommandLimits(gd06UnsanctionedOrdnance113, 5, 4, "both");
  describe("【Burst】Choose 1 enemy Unit. Deal 2 damage to it.", () => {
    it.each([true, false])(
      "Burst may be declined and only the owner can choose (accept=%s)",
      (accept) => {
        const game = GundamTestEngine.create(
          {
            play: [
              createMockUnit({ ap: 1, hp: 6 }),
              createMockUnit({ hp: 5 }),
              { card: createMockUnit({ hp: 6 }), damage: 1 },
            ],
          },
          {
            shieldArea: [gd06UnsanctionedOrdnance113, createMockUnit()],
            play: [createMockUnit({ hp: 1 })],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          friendly = op.getCardsInZone("battleArea")[0]!;
        restUnitsByAttackingDirectly(game, PLAYER_ONE, [ids[0]!]);
        answerOptional(op, accept);

        if (accept) chooseSingleTarget(op, p, ids, ids[1]!, [friendly]);
        expect(ids.map((id) => p.getDamage(id))).toEqual([0, accept ? 2 : 0, 1]);

        expect(op.getBoardView().pendingChoice).toBeFalsy();
        expect(op.getCardZone(gd06UnsanctionedOrdnance113)).toBe(`trash:${PLAYER_TWO}`);
      },
    );
  });
  describe("【Main】/【Action】Choose 1 damaged enemy Unit. Deal 5 damage to it.", () => {
    it.each([true, false])("applies the printed command at either timing (Action=%s)", (action) => {
      const unit = () => createMockUnit({ hp: 8 });
      const game = GundamTestEngine.create(
        {
          hand: [gd06UnsanctionedOrdnance113],
          resourceArea: activeResources(5),
          play: [{ card: unit(), damage: 1 }],
        },
        { play: [unit(), { card: unit(), damage: 1 }, { card: unit(), damage: 3 }] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea"),
        ally = p.getCardsInZone("battleArea")[0]!;
      if (action) {
        expectSuccess(p.passPhase());
        expectSuccess(op.passActionStep());
      }
      expectSuccess(p.playCommand(gd06UnsanctionedOrdnance113));

      chooseSingleTarget(p, op, ids.slice(1), ids[1]!, [ally, ids[0]!]);
      expect(ids.map((id) => op.getDamage(id))).toEqual([0, 6, 3]);

      expect(p.getCardZone(gd06UnsanctionedOrdnance113)).toBe(`trash:${PLAYER_ONE}`);
    });
    it("must have a legal target before spending resources", () => {
      const p = GundamTestEngine.create(
        { hand: [gd06UnsanctionedOrdnance113], resourceArea: activeResources(5) },
        { play: [createMockUnit()] },
      ).asPlayer(PLAYER_ONE);
      expectFailure(p.playCommand(gd06UnsanctionedOrdnance113), "NO_LEGAL_TARGETS");
      expect(p.getHand()).toHaveLength(1);
    });
  });
});
