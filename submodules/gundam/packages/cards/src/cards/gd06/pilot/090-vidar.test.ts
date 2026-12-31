import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";

import { describePilotAlias } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06Vidar090 } from "./090-vidar.ts";

/** @behavioral-proof complete */
describe("Vidar (GD06-090)", () => {
  describePlayLimits(gd06Vidar090, 4, 1);
  describePilotBurst(gd06Vidar090);
  describePilotAlias(gd06Vidar090, "Gaelio Bauduin");
  describe("【Attack】If you have 2 or more (Gjallarhorn) Units in play, choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.", () => {
    function attack(traits: string[][]) {
      const units = traits.map((trait) => createMockUnit({ traits: trait, ap: 2, hp: 5 }));
      const game = GundamTestEngine.create(
        {
          hand: [gd06Vidar090],
          play: units,
          resourceArea: [...activeResources(1), ...restedResources(3)],
        },
        {
          play: [4, 5, 6].map((ap) => createMockUnit({ ap, hp: 8, traits: ["gjallarhorn"] })),
          shieldArea: [createMockUnit()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.assignPilot(gd06Vidar090, units[0]!));
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expectSuccess(p.enterBattle(units[0]!, "direct"));
      return { p, op, targets: op.getCardsInZone("battleArea") };
    }
    it.each([0, 1])(
      "selects enemy %i with 5 or less AP when two friendly Gjallarhorn Units are in play",
      (i) => {
        const others = [["gjallarhorn"], ["gjallarhorn"]];
        const { p, op, targets } = attack(i === 0 ? others : [["tekkadan"], ...others]);
        expect(p.getBoardView().pendingChoice).toMatchObject({
          kind: "targetSelection",
          minTargets: 1,
          maxTargets: 1,
          legalTargetIds: targets.slice(0, 2),
        });
        for (const id of [targets[2]!, p.getCardsInZone("battleArea")[0]!]) {
          expectFailure(p.resolveEffect({ targets: [id] }), "ILLEGAL_TARGET");
        }
        expectSuccess(p.resolveEffect({ targets: [targets[i]!] }));
        expect(targets.map((id) => op.getDamage(id))).toEqual(i === 0 ? [1, 0, 0] : [0, 1, 0]);
      },
    );
    it("does not count the Pilot or any opposing Units towards the two", () => {
      const { p, op, targets } = attack([["gjallarhorn"], ["tekkadan"]]);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(targets.map((id) => op.getDamage(id))).toEqual([0, 0, 0]);
    });
  });
});
