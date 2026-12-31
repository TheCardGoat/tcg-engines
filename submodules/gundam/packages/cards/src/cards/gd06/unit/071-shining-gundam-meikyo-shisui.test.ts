import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockCommand,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd05DragonGundam035 as dragon } from "../../gd05/unit/035-dragon-gundam.ts";
import { gd05HokaKyotenJuzetsujin112 as move } from "../../gd05/command/112-hoka-kyoten-juzetsujin.ts";
import { gd06ShiningGundamMeikyoShisui071 } from "./071-shining-gundam-meikyo-shisui.ts";

/** @behavioral-proof complete */
describe("Shining Gundam (Meikyo Shisui) (GD06-071)", () => {
  describePlayLimits(gd06ShiningGundamMeikyoShisui071, 6, 5);
  describe("【Once per Turn】During your turn, when you activate a (Special Move) Command's 【Main】/【Action】, choose 1 enemy Unit. It gets AP-2 during this turn. If you do, this Unit gets AP+2.", () => {
    it("Q530 activates after Dragon Gundam uses Main on its paired Special Move", () => {
      const game = GundamTestEngine.create(
        {
          hand: [move],
          play: [gd06ShiningGundamMeikyoShisui071, dragon],
          resourceArea: activeResources(4),
          deck: 4,
        },
        {
          play: [
            { card: createMockUnit({ ap: 3, hp: 10 }), exhausted: true },
            createMockUnit({ ap: 5 }),
          ],
          deck: 4,
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("battleArea"),
        targets = op.getCardsInZone("battleArea"),
        pilot = p.getHand()[0]!;
      expectSuccess(p.playCommandAsPilot(move, dragon));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expectSuccess(p.enterBattle(dragon, targets[0]!));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        sourceCardId: ids[0],
      });
      chooseSingleTarget(p, op, targets, targets[0]!, [ids[0]!]);
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        sourceCardId: pilot,
      });
      chooseSingleTarget(p, op, ids, ids[1]!, [targets[0]!]);
      expect(p.getPilotId(ids[1]!)).toBe(pilot);
      expect(op.getVisibleCard(targets[0]!)?.effectiveAp).toBe(1);
      expect(p.getVisibleCard(ids[0]!)?.effectiveAp).toBe(6);
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(p.getDamage(dragon)).toBe(1);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(op.getVisibleCard(targets[0]!)?.effectiveAp).toBe(3);
      expect(p.getVisibleCard(ids[0]!)?.effectiveAp).toBe(6);
    });
    function command(special: boolean) {
      return createMockCommand({
        level: 1,
        cost: 0,
        traits: special ? ["special move"] : ["academy"],
        effects: [
          {
            type: "command",
            activation: { timing: ["main", "action"] },
            directives: [{ action: { action: "draw", count: 1 } }],
            sourceText: "【Main】/【Action】Draw 1.",
          },
        ],
      });
    }
    it("ignores an ordinary Command, requires an enemy target and applies only once per turn", () => {
      const game = GundamTestEngine.create(
        {
          play: [gd06ShiningGundamMeikyoShisui071],
          hand: [command(false), command(true), command(true)],
          resourceArea: activeResources(1),
          deck: 5,
        },
        { play: [createMockUnit({ ap: 5 })] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getHand(),
        targets = op.getCardsInZone("battleArea");
      expectSuccess(p.playCommand(ids[0]!));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expectSuccess(p.playCommand(ids[1]!));
      chooseSingleTarget(p, op, targets, targets[0]!);
      expectSuccess(p.playCommand(ids[2]!));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expect(op.getVisibleCard(targets[0]!)?.effectiveAp).toBe(3);
      expect(p.getVisibleCard(p.getCardsInZone("battleArea")[0]!)?.effectiveAp).toBe(6);
    });
    it("cannot grant itself AP without an enemy", () => {
      const p = GundamTestEngine.create({
        play: [gd06ShiningGundamMeikyoShisui071],
        hand: [command(true)],
        resourceArea: activeResources(1),
        deck: 4,
      }).asPlayer(PLAYER_ONE);
      expectSuccess(p.playCommand(p.getHand()[0]!));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expect(p.getVisibleCard(p.getCardsInZone("battleArea")[0]!)?.effectiveAp).toBe(4);
    });
    it("does not trigger in the opponent's Action step", () => {
      const game = GundamTestEngine.create(
        {
          play: [gd06ShiningGundamMeikyoShisui071],
          hand: [command(true)],
          resourceArea: activeResources(1),
          deck: 4,
        },
        { play: [createMockUnit()] },
        { initialActivePlayer: PLAYER_TWO },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(op.passPhase());
      expectSuccess(p.playCommand(p.getHand()[0]!));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expect(p.getVisibleCard(p.getCardsInZone("battleArea")[0]!)?.effectiveAp).toBe(4);
    });
  });
});
