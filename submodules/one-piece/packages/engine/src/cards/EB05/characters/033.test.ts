import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-033 Nico Robin", () => {
  test("at six fewer DON!! a Straw Hat Leader draws three, trashes two and adds four rested DON!!", () => {
    const south = OnePieceTestEngine.create(
      {
        leaderCardId: "OP01-001",
        hand: ["EB05-033"],
        activeDon: 2,
        donDeckCount: 8,
        deck: ["EB05-003", "EB05-015", "EB05-026", "EB05-032"],
      },
      { activeDon: 5, restedDon: 3 },
    ).asSouth();
    south.play("EB05-033");
    expect(south.view().players.south.handCount).toBe(3);
    expect(south.view().players.south.restedDon).toBe(1);
    south.trashFromHand("EB05-003", "EB05-026");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["EB05-015"]);
    expect(south.pendingDecision("effectAddDon").steps[0]).toMatchObject({ kind: "chooseOption" });
    south.chooseAddDon(4);
    expect(south.view().players.south.restedDon).toBe(5);
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.donDeckCount).toBe(4);
  });

  test.each([
    ["OP01-001", 7],
    ["OP01-031", 8],
  ] as const)(
    "FAQ — Leader %s against %i DON!! cannot resolve any part when a condition fails",
    (leaderCardId, activeDon) => {
      const south = OnePieceTestEngine.create(
        { leaderCardId, activeDon: 2, donDeckCount: 8, hand: ["EB05-033"] },
        { activeDon },
      ).asSouth();
      south.play("EB05-033");
      expect(south.hasPendingChoice()).toBe(false);
      expect(south.view().players.south.deckCount).toBe(10);
      expect(south.view().players.south.restedDon).toBe(1);
      expect(south.view().players.south.donDeckCount).toBe(8);
    },
  );
});
