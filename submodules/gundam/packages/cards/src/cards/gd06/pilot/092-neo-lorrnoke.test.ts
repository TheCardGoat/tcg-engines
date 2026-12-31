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
import { gd06NeoLorrnoke092 } from "./092-neo-lorrnoke.ts";

/** @behavioral-proof complete */
describe("Neo Lorrnoke (GD06-092)", () => {
  describePlayLimits(gd06NeoLorrnoke092, 4, 1);
  describePilotBurst(gd06NeoLorrnoke092);
  describePilotAlias(gd06NeoLorrnoke092, "Mu La Flaga");
  describe("【When Paired】If this is a (Phantom Pain)/(Orb) Unit, choose 1 enemy Unit whose AP is equal to or less than this Unit. Deal 1 damage to it.", () => {
    function pair(trait: string) {
      const host = createMockUnit({ traits: [trait], ap: 2, hp: 3 });
      const game = GundamTestEngine.create(
        {
          hand: [gd06NeoLorrnoke092],
          play: [host],
          resourceArea: [...activeResources(1), ...restedResources(3)],
        },
        { play: [2, 3, 4].map((ap) => createMockUnit({ ap, hp: 5 })) },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.assignPilot(gd06NeoLorrnoke092, host));
      return { p, op, targets: op.getCardsInZone("battleArea") };
    }
    it.each([
      ["phantom pain", 0],
      ["orb", 1],
    ] as const)("deals 1 for a %s Unit and checks current AP including its Pilot", (trait, i) => {
      const { p, op, targets } = pair(trait);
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
    });
    it("checks the Unit's traits and cannot use the traits of its Pilot", () => {
      const { p, op, targets } = pair("earth alliance");
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(targets.map((id) => op.getDamage(id))).toEqual([0, 0, 0]);
    });
  });
});
