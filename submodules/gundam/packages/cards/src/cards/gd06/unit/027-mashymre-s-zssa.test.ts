import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockBase,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06MashymreSZssa027 } from "./027-mashymre-s-zssa.ts";

/** @behavioral-proof complete */
describe("Mashymre's Zssa (GD06-027)", () => {
  describePlayLimits(gd06MashymreSZssa027, 3, 2);
  describe("【Deploy】Choose 1 of your (Neo Zeon) Units. During this turn, it may choose an active enemy Unit with 4 or less AP as its attack target.", () => {
    it.each([true, false])(
      "only the chosen Unit may attack an active enemy up through ap 4 this turn (attack %s)",
      (attack) => {
        const host = createMockUnit({ level: 4, hp: 8, traits: ["zeon"] });
        const game = GundamTestEngine.create(
          {
            hand: [gd06MashymreSZssa027],
            play: [
              host,
              createMockUnit({ level: 5, traits: ["neo zeon"] }),
              createMockUnit({ level: 6, traits: ["neo zeon"] }),
            ],
            resourceArea: [...activeResources(2), ...restedResources(1)],
            deck: 6,
          },
          {
            play: [
              ...[3, 4, 5].map((value) => createMockUnit({ ap: value })),
              { card: createMockUnit({ level: 8, ap: 8 }), exhausted: true },
            ],
            deck: 6,
            baseSection: [createMockBase({ hp: 9 })],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea");
        const [ineligible, a, b] = p.getCardsInZone("battleArea");
        expect(p.getLegalAttackTargets(a!)).not.toContain(ids[1]);
        expectSuccess(p.deployUnit(gd06MashymreSZssa027));
        const legal = p.getCardsInZone("battleArea").slice(1);
        chooseSingleTarget(p, op, legal, a!, [ineligible!, ids[0]!]);

        const targets = () => p.getLegalAttackTargets(a!).sort();
        const ordinary = [ids[3], "direct"].sort();
        expect(p.getLegalAttackTargets(b!).sort()).toEqual(ordinary);
        expect(targets()).toEqual([...ordinary, ids[0], ids[1]].sort());
        expectFailure(p.enterBattle(a!, ids[2]!));
        if (attack) {
          expectSuccess(p.enterBattle(a!, ids[1]!));
        } else {
          passTurnThroughPublicMoves(game, PLAYER_ONE);
          passTurnThroughPublicMoves(game, PLAYER_TWO);
          expect(targets()).toEqual(["direct"]);
          expectFailure(p.enterBattle(a!, ids[1]!));
        }
      },
    );
  });
});
