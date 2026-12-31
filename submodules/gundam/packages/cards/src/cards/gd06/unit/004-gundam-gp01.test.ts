import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockCommand,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06GundamGp01004 } from "./004-gundam-gp01.ts";

/** @behavioral-proof complete */
describe("Gundam GP01 (GD06-004)", () => {
  describePlayLimits(gd06GundamGp01004, 4, 2);
  describe("【During Link】【Destroyed】If it is your turn, return this Unit's paired Pilot to its owner's hand. Then, discard 1.", () => {
    it.each(["pilot", "command", "other Pilot", "enemy turn"] as const)(
      "returns the linked Pilot before choosing a discard (%s)",
      (mode) => {
        const enemyTurn = mode === "enemy turn";
        const pilot = createMockPilot({
          name: mode === "other Pilot" ? "Other" : "Kou Uraki",
          cost: 0,
          level: 0,
        });
        const game = GundamTestEngine.create(
          {
            play: [{ card: gd06GundamGp01004, exhausted: enemyTurn }],
            hand: [pilot, createMockCommand()],
            deck: 6,
            resourceArea: activeResources(1),
          },
          { play: [{ card: createMockUnit({ hp: 9, ap: 6 }), exhausted: !enemyTurn }], deck: 6 },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const [pilotId, cmd] = p.getHand(),
          id = p.getCardsInZone("battleArea")[0]!,
          foe = op.getCardsInZone("battleArea")[0]!;
        expectSuccess(p.assignPilot(pilot, gd06GundamGp01004));
        if (enemyTurn) {
          passTurnThroughPublicMoves(game, PLAYER_ONE);
          resolveUnitBattle(game, PLAYER_TWO, foe, id);
        } else resolveUnitBattle(game, PLAYER_ONE, id, foe);
        expect(p.getCardsInZone("trash")).toContain(id);
        if (mode === "other Pilot" || enemyTurn) {
          expect(p.getBoardView().pendingChoice).toBeFalsy();
          expect(p.getHand()).toEqual([cmd]);
          expect(p.getCardsInZone("trash")).toContain(pilotId);
          return;
        }
        expect(p.getHand()).toEqual([cmd, pilotId]);
        expect(JSON.stringify(op.getBoardView())).not.toContain(cmd!);
        const discard = mode === "pilot" ? pilotId! : cmd!;
        chooseSingleTarget(p, op, [cmd!, pilotId!], discard, [id, foe]);
        expect(p.getHand()).toEqual(mode === "pilot" ? [cmd] : [pilotId]);
        expect(p.getCardsInZone("trash")).toContain(discard);
      },
    );
  });
});
