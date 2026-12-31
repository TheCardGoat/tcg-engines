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
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06KelleyLayzner095 } from "./095-kelley-layzner.ts";

/** @behavioral-proof complete */
describe("Kelley Layzner (GD06-095)", () => {
  describePlayLimits(gd06KelleyLayzner095, 3, 1);
  describePilotBurst(gd06KelleyLayzner095);
  describe("【Attack】You may deal 1 damage to this Unit. If you do, choose 1 of your (Zeon) Units. It gets AP+2 during this turn.", () => {
    it.each([true, false])(
      "self damage and AP require the optional payment (accept %s)",
      (accept) => {
        const host = createMockUnit({ traits: ["zeon"], ap: 2, hp: 3 });
        const game = GundamTestEngine.create(
          {
            hand: [gd06KelleyLayzner095],
            play: [
              host,
              createMockUnit({ traits: ["zeon"], ap: 3 }),
              createMockUnit({ traits: ["neo zeon"] }),
            ],
            deck: 5,
            resourceArea: [...activeResources(1), ...restedResources(2)],
          },
          {
            baseSection: [createMockBase({ hp: 9 })],
            play: [createMockUnit({ traits: ["zeon"] })],
            deck: 4,
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const [source, ally, other] = p.getCardsInZone("battleArea");
        expectSuccess(p.assignPilot(gd06KelleyLayzner095, host));
        expectSuccess(p.enterBattle(host, "direct"));
        expect(p.getDamage(host)).toBe(0);
        answerOptional(p, accept);
        if (accept)
          chooseSingleTarget(p, op, [source!, ally!], ally!, [
            other!,
            op.getCardsInZone("battleArea")[0]!,
          ]);
        expect(p.getBoardView().pendingChoice).toBeFalsy();
        expect(p.getDamage(host)).toBe(accept ? 1 : 0);
        expect(p.getVisibleCard(ally!)?.effectiveAp).toBe(accept ? 5 : 3);
        expectSuccess(op.passBlock());
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        expect(p.getVisibleCard(ally!)?.effectiveAp).toBe(accept ? 5 : 3);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(p.getVisibleCard(ally!)?.effectiveAp).toBe(3);
      },
    );
  });
});
