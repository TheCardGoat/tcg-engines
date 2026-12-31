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
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd03BridgeCrew105 } from "../../gd03/command/105-bridge-crew.ts";
import { gd06BlastImpulseGundam058 } from "./058-blast-impulse-gundam.ts";

/** @behavioral-proof complete */
describe("Blast Impulse Gundam (GD06-058)", () => {
  describePlayLimits(gd06BlastImpulseGundam058, 4, 2);
  describe("On the turn this Unit is deployed, it may choose a rested enemy Unit as its attack target and attack it.", () => {
    it.each(["none", "other", "link"] as const)(
      "Q524 keeps Bridge Crew separate from permission to attack now (%s Pilot)",
      (pair) => {
        const pilot = createMockPilot({
          name: pair === "link" ? "Lunamaria Hawke" : "Other",
          level: 1,
          cost: 0,
        });
        const game = GundamTestEngine.create(
          {
            hand: [gd06BlastImpulseGundam058, pilot, gd03BridgeCrew105],
            resourceArea: [...activeResources(3), ...restedResources(1)],
            play: [createMockUnit({ traits: ["zaft"] })],
          },
          {
            play: [{ card: createMockUnit(), exhausted: true }, createMockUnit()],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const [rested, active] = op.getCardsInZone("battleArea");
        expectSuccess(p.deployUnit(gd06BlastImpulseGundam058));
        const [other, source] = p.getCardsInZone("battleArea");
        expect(p.getLegalAttackTargets(source!)).toEqual([rested]);
        expectFailure(p.enterBattle(source!, "direct"));
        expectFailure(p.enterBattle(source!, active!));
        if (pair !== "none") expectSuccess(p.assignPilot(pilot, source!));
        expectSuccess(p.playCommand(gd03BridgeCrew105));
        chooseSingleTarget(p, op, [other!, source!], source!);
        if (pair === "link") {
          expect(p.getLegalAttackTargets(source!)).toEqual(
            expect.arrayContaining(["direct", active, rested]),
          );
          expectSuccess(p.enterBattle(source!, active!));
        } else {
          expect(p.getLegalAttackTargets(source!)).toEqual([rested]);
          expectFailure(p.enterBattle(source!, active!));
          expectFailure(p.enterBattle(source!, "direct"));
          expectSuccess(p.enterBattle(source!, rested!));
        }
      },
    );
    it("has no legal attack when all enemies are active", () => {
      const p = GundamTestEngine.create(
        { hand: [gd06BlastImpulseGundam058], resourceArea: activeResources(4) },
        { play: [createMockUnit()] },
      ).asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06BlastImpulseGundam058));
      expect(p.getLegalAttackTargets(gd06BlastImpulseGundam058)).toEqual([]);
      expectFailure(p.enterBattle(gd06BlastImpulseGundam058, "direct"));
    });
  });
});
