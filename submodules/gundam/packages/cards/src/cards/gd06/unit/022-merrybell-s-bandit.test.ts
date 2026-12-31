import { describe, expect, it } from "vite-plus/test";
import {
  createMockUnit,
  createMockPilot,
  expectSuccess,
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06MerrybellSBandit022 } from "./022-merrybell-s-bandit.ts";

/** @behavioral-proof complete */
describe("Merrybell's Bandit (GD06-022) — CR 5-22 and 13-1-5-4", () => {
  describePlayLimits(gd06MerrybellSBandit022, 6, 4);
  function pair(link: boolean, firstStrike: boolean, minimumAp: number) {
    const pilot = createMockPilot({
      traits: link ? ["moonrace"] : [],
      cost: 0,
      level: 0,
      apBonus: 0,
      hpBonus: 0,
      keywordEffects: firstStrike ? [{ keyword: "FirstStrike" }] : [],
    });
    const engine = GundamTestEngine.create(
      { hand: [pilot], play: [gd06MerrybellSBandit022] },
      { play: [createMockUnit({ ap: minimumAp, hp: 4 }), createMockUnit({ ap: 4, hp: 1 })] },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const bandit = p1.getCardsInZone("battleArea")[0]!;
    const enemy = p2.getCardsInZone("battleArea")[0]!;
    expectSuccess(p1.assignPilot(pilot, bandit));
    return { p1, p2, bandit, enemy };
  }

  it("chooses an active enemy at 3 AP and skips attack declaration, resting and blocking", () => {
    const { p1, p2, bandit, enemy } = pair(true, false, 3);
    expect(p1.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: [enemy],
    });
    expectSuccess(p1.resolveEffect({ targets: [enemy] }));
    expect(p2.getCardZone(enemy)).toBe("trash:" + PLAYER_TWO);
    expect(p1.getDamage(bandit)).toBe(3);
    expect(p1.isExhausted(bandit)).toBe(false);
  });

  it("applies First Strike even though the attack step was skipped", () => {
    const { p1, p2, bandit, enemy } = pair(true, true, 3);
    expectSuccess(p1.resolveEffect({ targets: [enemy] }));
    expect(p2.getCardZone(enemy)).toBe("trash:" + PLAYER_TWO);
    expect(p1.getDamage(bandit)).toBe(0);
  });

  it("does not battle on an unlinked pairing or with no qualifying enemy", () => {
    for (const { p1, p2, bandit, enemy } of [pair(false, false, 3), pair(true, false, 4)]) {
      expect(p1.getBoardView().pendingChoice).toBeUndefined();
      expect(p1.getDamage(bandit)).toBe(0);
      expect(p2.getDamage(enemy)).toBe(0);
    }
  });
});
