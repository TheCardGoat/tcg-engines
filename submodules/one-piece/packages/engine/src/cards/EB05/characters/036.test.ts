import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-036 Tsuru", () => {
  test("a Navy Leader draws first and can add one rested DON!!", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP02-093",
      hand: ["EB05-036"],
      activeDon: 4,
      donDeckCount: 6,
    }).asSouth();
    south.play("EB05-036");
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.pendingDecision("effectAddDon").steps[0]).toMatchObject({ kind: "chooseOption" });
    south.chooseAddDon(1);
    expect(south.view().players.south.restedDon).toBe(5);
    expect(south.view().players.south.donDeckCount).toBe(5);
  });

  test("choosing zero still draws one card", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP02-093",
      hand: ["EB05-036"],
      activeDon: 4,
    }).asSouth();
    south.play("EB05-036");
    south.chooseAddDon(0);
    expect(south.view().players.south.restedDon).toBe(4);
    expect(south.view().players.south.handCount).toBe(1);
  });

  test("a Leader without Navy gets neither benefit", () => {
    const south = OnePieceTestEngine.create({ hand: ["EB05-036"], activeDon: 4 }).asSouth();
    south.play("EB05-036");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.restedDon).toBe(4);
    expect(south.view().players.south.handCount).toBe(0);
  });
});
