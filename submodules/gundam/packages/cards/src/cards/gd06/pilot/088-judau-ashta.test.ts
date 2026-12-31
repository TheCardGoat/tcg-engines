import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockCommand,
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06JudauAshta088 } from "./088-judau-ashta.ts";

/** @behavioral-proof complete */
describe("Judau Ashta (GD06-088)", () => {
  describePlayLimits(gd06JudauAshta088, 5, 1);
  describePilotBurst(gd06JudauAshta088);
  describe("【During Link】【Destroyed】Choose 1 (Gundam Team) Unit card that is Lv.2 or lower from your trash. Add it to your hand.", () => {
    it.each([true, false])(
      "returns one level 1–2 Gundam Team Unit after the host leaves play (Link %s)",
      (link) => {
        const host = createMockUnit({
          linkCondition: link ? "[Judau Ashta]" : "[Someone Else]",
          hp: 2,
          ap: 2,
        });
        const member = (level: number) => createMockUnit({ traits: ["gundam team"], level });
        const game = GundamTestEngine.create(
          {
            play: [host],
            hand: [gd06JudauAshta088],
            resourceArea: [...activeResources(1), ...restedResources(4)],
            trash: [
              member(1),
              member(2),
              member(3),
              createMockUnit({ level: 2 }),
              createMockCommand({ traits: ["gundam team"], level: 2 }),
            ],
          },
          {
            play: [{ card: createMockUnit({ hp: 9, ap: 6 }), exhausted: true }],
            trash: [member(2)],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const id = p.getCardsInZone("battleArea")[0]!,
          foe = op.getCardsInZone("battleArea")[0]!,
          trash = p.getCardsInZone("trash");
        expectSuccess(p.assignPilot(gd06JudauAshta088, host));
        resolveUnitBattle(game, PLAYER_ONE, id, foe);
        expect(p.getCardsInZone("trash")).toContain(id);
        if (link)
          chooseSingleTarget(p, op, trash.slice(0, 2), trash[1]!, [
            ...trash.slice(2),
            id,
            op.getCardsInZone("trash")[0]!,
          ]);
        expect(p.getHand()).toEqual(link ? [trash[1]] : []);
        expect(p.getBoardView().pendingChoice).toBeFalsy();
      },
    );
  });
});
