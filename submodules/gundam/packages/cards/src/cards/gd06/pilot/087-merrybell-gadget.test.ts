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
import { gd06MerrybellGadget087 } from "./087-merrybell-gadget.ts";

/** @behavioral-proof complete */
describe("Merrybell Gadget (GD06-087)", () => {
  describePlayLimits(gd06MerrybellGadget087, 4, 1);
  describePilotBurst(gd06MerrybellGadget087);
  describe("【Attack】Choose 1 of your (Ghingnham Fleet) Units. During this turn, it may choose an active enemy Unit that is Lv.4 or lower as its attack target.", () => {
    it.each([true, false])(
      "only the chosen Unit may attack an active enemy up through level 4 this turn (attack %s)",
      (attack) => {
        const host = createMockUnit({ level: 4, hp: 8, traits: ["zeon"] });
        const game = GundamTestEngine.create(
          {
            hand: [gd06MerrybellGadget087],
            play: [
              host,
              createMockUnit({ level: 5, traits: ["ghingnham fleet"] }),
              createMockUnit({ level: 6, traits: ["ghingnham fleet"] }),
            ],
            resourceArea: [...activeResources(1), ...restedResources(3)],
            deck: 6,
          },
          {
            play: [
              ...[3, 4, 5].map((value) => createMockUnit({ level: value })),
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
        expectSuccess(p.assignPilot(gd06MerrybellGadget087, host));
        expectSuccess(p.enterBattle(host, "direct"));
        const legal = [a!, b!];
        chooseSingleTarget(p, op, legal, a!, [ineligible!, ids[0]!]);
        expectSuccess(op.passBlock());
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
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
