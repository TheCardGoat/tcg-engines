import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectBlockerAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06SturmUndDrang119 as sturm } from "../command/119-sturm-und-drang.ts";
import { gd06CrybabyPoe121 as nonlink } from "../command/121-crybaby-poe.ts";
import { gd06ShadowGundam066 } from "./066-shadow-gundam.ts";

/** @behavioral-proof complete */
describe("Shadow Gundam (GD06-066)", () => {
  describePlayLimits(gd06ShadowGundam066, 6, 4);
  describe("<Blocker> (Rest this Unit to change the attack target to it.)", () => {
    it("intercepts an attack with Blocker", () => expectBlockerAbility(gd06ShadowGundam066));
  });
  describe("【During Link】【Attack】Activate 【Action】 on the card paired with this Unit.", () => {
    it("Q526–527 activates Sturm und Drang during Link without spending another Resource or discarding it", () => {
      const game = GundamTestEngine.create(
        {
          hand: [sturm],
          play: [gd06ShadowGundam066],
          resourceArea: [...activeResources(1), ...restedResources(4)],
        },
        { play: [2, 3, 4].map((hp) => createMockUnit({ hp })), shieldArea: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const id = p.getCardsInZone("battleArea")[0]!,
        pilot = p.getHand()[0]!,
        ids = op.getCardsInZone("battleArea");
      expectSuccess(p.playCommandAsPilot(sturm, id));
      expect(p.getPilotId(id)).toBe(pilot);
      expect(p.getCardsInZone("resourceArea").every((r) => p.isExhausted(r))).toBe(true);
      expectSuccess(p.enterBattle(id, "direct"));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        sourceCardId: pilot,
      });
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[1]!, [ids[2]!, id]);
      expect(op.isExhausted(ids[1]!)).toBe(true);
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(p.getPilotId(id)).toBe(pilot);
      expect(p.getCardZone(pilot)).toBe(`battleArea:${PLAYER_ONE}`);
    });
    it("does not activate Action on an unlinked Command", () => {
      const game = GundamTestEngine.create(
        {
          hand: [nonlink],
          play: [gd06ShadowGundam066],
          resourceArea: activeResources(4),
        },
        { play: [createMockUnit({ hp: 2, traits: ["aeug"] })], shieldArea: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.playCommandAsPilot(nonlink, gd06ShadowGundam066));
      expectSuccess(p.enterBattle(gd06ShadowGundam066, "direct"));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
    });
  });
});
