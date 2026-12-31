import { visibleNumbers } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06XavierOlivette096 } from "./096-xavier-olivette.ts";

/** @behavioral-proof complete */
describe("Xavier Olivette (GD06-096)", () => {
  describePlayLimits(gd06XavierOlivette096, 4, 1);
  describePilotBurst(gd06XavierOlivette096);
  describe("【During Link】【Attack】Place the top card of your deck into your trash. If you place a (Zeon)/(Alphacide) card with this effect, all enemy Units get AP-1 during this battle.", () => {
    it.each([
      ["zeon", true, true],
      ["alphacide", true, true],
      ["zaft", true, false],
      ["zeon", false, false],
    ] as const)(
      "checks the milled card (%s) and Link (%s) before all enemy Units receive AP-1 (%s)",
      (trait, link, hit) => {
        const host = createMockUnit({
          linkCondition: link ? "[Xavier Olivette]" : "[Someone Else]",
          hp: 6,
        });
        const top = createMockUnit({ traits: [trait] });
        const game = GundamTestEngine.create(
          {
            hand: [gd06XavierOlivette096],
            play: [host, createMockUnit({ ap: 4 })],
            resourceArea: [...activeResources(1), ...restedResources(3)],
            deck: [createMockUnit(), top],
            trash: [createMockUnit({ traits: ["zeon"] })],
          },
          {
            play: [
              createMockUnit({ traits: ["zeon"], ap: 5 }),
              { card: createMockUnit({ traits: ["academy"], ap: 4, hp: 10 }), exhausted: true },
            ],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const enemy = op.getCardsInZone("battleArea");
        expectSuccess(p.assignPilot(gd06XavierOlivette096, host));
        expectSuccess(p.enterBattle(host, enemy[1]!));
        expect(visibleNumbers(p, "trash").includes(top.cardNumber)).toBe(link);
        expect(p.getCardsInZone("deck")).toHaveLength(link ? 1 : 2);
        expect(p.getBoardView().pendingChoice).toBeFalsy();
        const stats = () => enemy.map((id) => op.getVisibleCard(id)?.effectiveAp);
        expect(stats()).toEqual(hit ? [4, 3] : [5, 4]);
        expect(p.getVisibleCard(p.getCardsInZone("battleArea")[1]!)?.effectiveAp).toBe(4);
        expectSuccess(op.passBlock());
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        expect(p.getDamage(host)).toBe(hit ? 3 : 4);
        expect(stats()).toEqual([5, 4]);
      },
    );
  });
});
