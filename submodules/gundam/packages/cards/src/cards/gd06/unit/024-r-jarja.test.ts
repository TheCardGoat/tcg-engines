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
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06RJarja024 } from "./024-r-jarja.ts";

/** @behavioral-proof complete */
describe("R-Jarja (GD06-024)", () => {
  describePlayLimits(gd06RJarja024, 5, 4);

  describe("【Destroyed】Choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.", () => {
    function setup(eligible = true) {
      const block = (ap: number) =>
        createMockUnit({ ap, hp: 6, keywordEffects: [{ keyword: "Blocker" }] });
      const friendly = block(2),
        survivor = block(4),
        plain = createMockUnit({ ap: 3 }),
        target = block(3);
      const game = GundamTestEngine.create(
        { play: [gd06RJarja024, friendly] },
        { play: [{ card: survivor, exhausted: true }, plain, ...(eligible ? [target] : [])] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const [high, normal, legal] = op.getCardsInZone("battleArea");
      expectSuccess(p.enterBattle(gd06RJarja024, high!));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(p.getCardZone(gd06RJarja024)).toBe(`trash:${PLAYER_ONE}`);
      return {
        p,
        op,
        legal: legal!,
        normal: normal!,
        high: high!,
        friend: p.getCardsInZone("battleArea")[0]!,
      };
    }
    it("destroys the chosen AP three Blocker after this Unit leaves play", () => {
      const { p, op, legal, normal, high } = setup();
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        legalTargetIds: [legal],
      });
      expectSuccess(p.resolveEffect({ targets: [legal] }));
      expect(op.getCardZone(legal)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getCardZone(normal)).toBe(`battleArea:${PLAYER_TWO}`);
      expect(op.getDamage(high)).toBe(4);
    });
    it.each(["normal", "high", "friend"] as const)("excludes the %s Unit", (invalid) => {
      const x = setup();
      expectFailure(x.p.resolveEffect({ targets: [x[invalid]] }), "ILLEGAL_TARGET");
      expectSuccess(x.p.resolveEffect({ targets: [x.legal] }));
    });
    it("does not ask for a choice if no enemy qualifies", () => {
      const { p, op } = setup(false);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(op.getCardsInZone("battleArea")).toHaveLength(2);
    });
    it("does not destroy on deployment", () => {
      const enemy = createMockUnit({ ap: 2, keywordEffects: [{ keyword: "Blocker" }] });
      const game = GundamTestEngine.create(
        { hand: [gd06RJarja024], resourceArea: [...activeResources(4), ...restedResources(1)] },
        { play: [enemy] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06RJarja024));
      expect(p.getCardZone(gd06RJarja024)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(game.asPlayer(PLAYER_TWO).getCardZone(enemy)).toBe(`battleArea:${PLAYER_TWO}`);
    });
  });
});
