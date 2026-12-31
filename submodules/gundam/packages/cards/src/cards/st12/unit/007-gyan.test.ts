import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st12Gyan007 } from "./007-gyan.ts";

/** @behavioral-proof complete */
describe("Gyan (ST12-007)", () => {
  describePlayLimits(st12Gyan007, 2, 2);
  describe("【When Linked】This Unit gains <First Strike> during this turn. (While this Unit is attacking, it deals damage before the enemy Unit.)", () => {
    it.each([true, false])(
      "first strike after pairing requires a Link (%s) and expires with the turn",
      (link) => {
        const pilot = createMockPilot({
          name: link ? "M'Quve" : "Other",
          apBonus: 0,
          hpBonus: 0,
          level: 0,
          cost: 0,
        });
        const game = GundamTestEngine.create(
          { play: [st12Gyan007], hand: [pilot], deck: 5 },
          {
            play: [{ card: createMockUnit({ ap: 3, hp: 3 }), exhausted: true }],
            deck: 6,
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const id = p.getCardsInZone("battleArea")[0]!,
          enemy = op.getCardsInZone("battleArea")[0]!;
        expectSuccess(p.assignPilot(pilot, st12Gyan007));
        expect(p.getVisibleCard(id)?.keywords.includes("FirstStrike")).toBe(link);
        expectSuccess(p.enterBattle(id, enemy));
        expectSuccess(op.passBlock());
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        expect(op.getCardsInZone("trash")).toContain(enemy);
        expect(p.getCardsInZone("battleArea").includes(id)).toBe(link);
        if (link) {
          passTurnThroughPublicMoves(game, PLAYER_ONE);
          expect(p.getVisibleCard(id)?.keywords).not.toContain("FirstStrike");
        }
      },
    );
  });
});
