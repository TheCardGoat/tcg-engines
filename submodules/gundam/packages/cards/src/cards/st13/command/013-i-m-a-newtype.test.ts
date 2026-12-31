import { describe, expect, it } from "vite-plus/test";
import {
  activeResources,
  createMockUnit,
  expectSuccess,
  GundamTestEngine,
  PLAYER_ONE,
} from "@tcg/gundam-engine";
import {
  describeCommandLimits,
  describePilotCommand,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { st13IMANewtype013 } from "./013-i-m-a-newtype.ts";

/** @behavioral-proof complete */
describe("I'm a Newtype (ST13-013)", () => {
  describeCommandLimits(st13IMANewtype013, 4, 1, "main");
  describePilotCommand(st13IMANewtype013, "Carris Nautilus", 4, 1);
  it("offers one or two active Bit / Funnel tokens when played as a command", () => {
    for (const count of [1, 2]) {
      const p1 = GundamTestEngine.create({
        hand: [st13IMANewtype013],
        resourceArea: activeResources(4),
      }).asPlayer(PLAYER_ONE);
      expectSuccess(p1.playCommand(st13IMANewtype013));
      expect(p1.getBoardView().pendingChoice).toMatchObject({ kind: "chooseOne" });
      expectSuccess(p1.resolveEffect({ chooseOneAnswers: { 0: count - 1 } }));
      const units = p1.getCardsInZone("battleArea");
      expect(units).toHaveLength(count);
      for (const token of units) {
        expect(p1.getVisibleCard(token)).toMatchObject({ effectiveAp: 2, effectiveHp: 2 });
        expect(p1.isExhausted(token)).toBe(false);
      }
    }
  });
  it("pairs Carris Nautilus with the chosen Unit for AP+1 HP+1", () => {
    const unit = createMockUnit({ ap: 3, hp: 3 });
    const p1 = GundamTestEngine.create({
      hand: [st13IMANewtype013],
      play: [unit],
      resourceArea: activeResources(4),
    }).asPlayer(PLAYER_ONE);
    const target = p1.getCardsInZone("battleArea")[0]!;
    expectSuccess(p1.playCommandAsPilot(st13IMANewtype013, target));
    expect(p1.getVisibleCard(target)).toMatchObject({ effectiveAp: 4, effectiveHp: 4 });
    expect(p1.getBoardView().pendingChoice).toBeUndefined();
  });
});
