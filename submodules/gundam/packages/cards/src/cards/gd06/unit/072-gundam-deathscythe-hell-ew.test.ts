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
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06GundamDeathscytheHellEw072 } from "./072-gundam-deathscythe-hell-ew.ts";

/** @behavioral-proof complete */
describe("Gundam Deathscythe Hell (EW) (GD06-072)", () => {
  describePlayLimits(gd06GundamDeathscytheHellEw072, 5, 3);
  describe("【During Pair】【Destroyed】If you have another (G Team)/(Preventer) Unit in play, you may choose 1 Command card that is Lv.5 or lower from your trash. Add it to your hand.", () => {
    it.each([
      ["g team", true, true],
      ["preventer", true, true],
      ["g team", true, false],
      ["zeon", true, false],
      ["g team", false, false],
    ] as const)(
      "the companion (%s) and Pilot (%s) gate optional retrieval (accepted %s)",
      (trait, pair, accept) => {
        const pilot = createMockPilot({ cost: 0, level: 0 });
        const game = GundamTestEngine.create(
          {
            play: [gd06GundamDeathscytheHellEw072, createMockUnit({ traits: [trait] })],
            hand: [pilot],
            resourceArea: activeResources(1),
            trash: [
              createMockCommand({ level: 1 }),
              createMockCommand({ level: 5 }),
              createMockCommand({ level: 6 }),
              createMockUnit({ level: 2 }),
            ],
          },
          {
            play: [{ card: createMockUnit({ hp: 9, ap: 6 }), exhausted: true }],
            trash: [createMockCommand({ level: 4 })],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const id = p.getCardsInZone("battleArea")[0]!,
          foe = op.getCardsInZone("battleArea")[0]!;
        const trash = p.getCardsInZone("trash");
        if (pair) expectSuccess(p.assignPilot(pilot, gd06GundamDeathscytheHellEw072));
        const before = p.getHand();
        resolveUnitBattle(game, PLAYER_ONE, id, foe);
        expect(p.getCardsInZone("trash")).toContain(id);
        if (pair && trait !== "zeon") answerOptional(p, accept);
        if (accept)
          chooseSingleTarget(p, op, trash.slice(0, 2), trash[1]!, [
            ...trash.slice(2),
            id,
            op.getCardsInZone("trash")[0]!,
          ]);
        expect(p.getBoardView().pendingChoice).toBeFalsy();
        expect(p.getHand()).toEqual(accept ? [trash[1]] : before);
        expect(p.getCardsInZone("trash").includes(trash[1]!)).toBe(!accept);
      },
    );
  });
});
