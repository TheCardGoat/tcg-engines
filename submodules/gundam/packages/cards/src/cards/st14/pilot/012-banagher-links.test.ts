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
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st14BanagherLinks012 } from "./012-banagher-links.ts";

/** @behavioral-proof complete */
describe("Banagher Links (ST14-012)", () => {
  describePlayLimits(st14BanagherLinks012, 4, 1);
  describePilotBurst(st14BanagherLinks012);
  describe("【When Paired】Choose 1 friendly Unit that is Lv.5 or higher. During this turn, it may choose an active enemy Unit with 5 or less AP as its attack target.", () => {
    it.each([true, false])(
      "only the chosen Unit may attack an active enemy up through ap 5 this turn (attack %s)",
      (attack) => {
        const host = createMockUnit({ level: 4, hp: 8, traits: ["zeon"] });
        const game = GundamTestEngine.create(
          {
            hand: [st14BanagherLinks012],
            play: [host, createMockUnit({ level: 5 }), createMockUnit({ level: 6 })],
            resourceArea: [...activeResources(1), ...restedResources(3)],
            deck: 6,
          },
          {
            play: [
              ...[4, 5, 6].map((value) => createMockUnit({ ap: value })),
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
        expectSuccess(p.assignPilot(st14BanagherLinks012, host));
        const legal = [a!, b!];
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
