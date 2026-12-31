import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockBase,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06McgillisFareed089 } from "./089-mcgillis-fareed.ts";

/** @behavioral-proof complete */
describe("McGillis Fareed (GD06-089)", () => {
  describePlayLimits(gd06McgillisFareed089, 4, 1);
  describePilotBurst(gd06McgillisFareed089);
  describe("【During Link】When this Unit destroys an enemy shield area card with battle damage, choose 1 of your (Gjallarhorn) Units. During this turn, it may choose an active enemy Unit that is Lv.5 or lower as its attack target.", () => {
    it.each(["base", "shield", "nonlink", "breach"] as const)(
      "Q533 needs a Link and shield-area battle kill, not Breach (%s)",
      (mode) => {
        const host = createMockUnit({
          linkCondition: mode === "nonlink" ? "[Other]" : "[McGillis Fareed]",
          level: 5,
          ap: 3,
          keywordEffects: mode === "breach" ? [{ keyword: "Breach", value: 2 }] : [],
        });
        const friend = () => createMockUnit({ traits: ["gjallarhorn"], ap: 2, hp: 6 });
        const game = GundamTestEngine.create(
          {
            play: [host, friend(), friend(), createMockUnit({ traits: ["tekkadan"] })],
            hand: [gd06McgillisFareed089],
            resourceArea: activeResources(4),
            deck: 4,
          },
          {
            play: [
              createMockUnit({ level: 5, hp: 5, ap: 1 }),
              createMockUnit({ level: 6 }),
              { card: createMockUnit({ hp: 1, ap: 0 }), exhausted: true },
            ],
            baseSection: mode === "base" ? [createMockBase({ hp: 4 })] : [],
            shieldArea: [createMockUnit(), createMockUnit()],
            deck: 4,
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          targets = op.getCardsInZone("battleArea");
        expectSuccess(p.assignPilot(gd06McgillisFareed089, host));
        if (mode === "breach") resolveUnitBattle(game, PLAYER_ONE, ids[0]!, targets[2]!);
        else restUnitsByAttackingDirectly(game, PLAYER_ONE, [ids[0]!]);
        if (mode === "nonlink" || mode === "breach") {
          expect(op.shieldCount()).toBe(1);
          expect(p.getBoardView().pendingChoice).toBeFalsy();
          expectFailure(p.enterBattle(ids[2]!, targets[0]!));
          return;
        }
        chooseSingleTarget(p, op, ids.slice(1, 3), ids[2]!, [ids[3]!, targets[0]!]);
        expectFailure(p.enterBattle(ids[1]!, targets[0]!));
        expectFailure(p.enterBattle(ids[2]!, targets[1]!));
        resolveUnitBattle(game, PLAYER_ONE, ids[2]!, targets[0]!);
        expect(op.getDamage(targets[0]!)).toBe(2);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        passTurnThroughPublicMoves(game, PLAYER_TWO);
        expectFailure(p.enterBattle(ids[2]!, targets[0]!));
      },
    );
  });
});
