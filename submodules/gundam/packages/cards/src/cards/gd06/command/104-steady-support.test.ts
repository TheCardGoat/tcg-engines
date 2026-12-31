import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describePilotCommand } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06SteadySupport104 } from "./104-steady-support.ts";

/** @behavioral-proof complete */
describe("Steady Support (GD06-104)", () => {
  describeCommandLimits(gd06SteadySupport104, 2, 1, "both");
  describePilotCommand(gd06SteadySupport104, "Chuck Keith", 2, 1);
  describe("【Main】/【Action】Choose 1 enemy Unit with 3 or less HP. Return it to its owner's hand.", () => {
    it.each([false, true])(
      "returns a chosen 3 HP enemy with its Pilot, Action step %s",
      (action) => {
        const pilot = createMockPilot({ level: 0, cost: 0, hpBonus: 1 });
        const host = createMockUnit({ level: 1, hp: 3 });
        const game = GundamTestEngine.create(
          {
            hand: [gd06SteadySupport104],
            play: [createMockUnit({ hp: 1 })],
            resourceArea: activeResources(2),
            deck: 4,
          },
          {
            hand: [pilot],
            play: [{ card: host, damage: 1 }, createMockUnit({ hp: 2 }), createMockUnit({ hp: 4 })],
            deck: 5,
          },
          { initialActivePlayer: PLAYER_TWO },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea"),
          pilotId = op.getHand()[0]!;
        expectSuccess(op.assignPilot(pilot, host));
        passTurnThroughPublicMoves(game, PLAYER_TWO);
        if (action) {
          expectSuccess(p.passPhase());
          expectSuccess(op.passActionStep());
        }
        expectSuccess(p.playCommand(gd06SteadySupport104));
        chooseSingleTarget(p, op, ids.slice(0, 2), ids[0]!, [
          ids[2]!,
          pilotId,
          p.getCardsInZone("battleArea")[0]!,
        ]);
        expect(op.getHand()).toEqual([ids[0], pilotId]);
        expect(op.getCardsInZone("battleArea")).toEqual(ids.slice(1));
        expect(op.getDamage(ids[0]!)).toBe(0);
        expect(op.getPilotId(ids[0]!)).toBeUndefined();
        expect(p.getCardZone(gd06SteadySupport104)).toBe(`trash:${PLAYER_ONE}`);
      },
    );
  });
});
