import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockCommand,
  createMockUnit,
  createMockBase,
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { st14PaptimusScirocco011 } from "./011-paptimus-scirocco.ts";

/** @behavioral-proof complete */
describe("Paptimus Scirocco (ST14-011)", () => {
  describePlayLimits(st14PaptimusScirocco011, 4, 1);
  describePilotBurst(st14PaptimusScirocco011);
  describe("【Attack】Choose 1 enemy Unit. Reduce its AP during this battle by an amount equal to the number of rested enemy Units.", () => {
    it.each([0, 1, 2, 3])(
      "counts %i rested enemies once when attacking and expires after battle",
      (count) => {
        const host = createMockUnit({ ap: 2, hp: 7 });
        const game = GundamTestEngine.create(
          {
            play: [host, { card: createMockUnit(), exhausted: true }],
            hand: [st14PaptimusScirocco011],
            resourceArea: [...activeResources(1), ...restedResources(3)],
          },
          {
            play: Array.from({ length: 3 }, (_, i) => ({
              card: createMockUnit({ ap: 5, hp: 8 }),
              exhausted: i < count,
            })),
            baseSection: [{ card: createMockBase({ hp: 9 }), exhausted: true }],
            shieldArea: Array.from({ length: 4 }, () => createMockCommand()),
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea");
        expectSuccess(p.assignPilot(st14PaptimusScirocco011, host));
        expectSuccess(p.enterBattle(host, "direct"));
        chooseSingleTarget(p, op, ids, ids[1]!, [
          p.getCardsInZone("battleArea")[1]!,
          op.getCardsInZone("baseSection")[0]!,
        ]);
        const attack = () => ids.map((id) => op.getVisibleCard(id)?.effectiveAp);
        expect(attack()).toEqual([5, 5 - count, 5]);
        expectSuccess(op.passBlock());
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        expect(attack()).toEqual([5, 5, 5]);
      },
    );
  });
});
