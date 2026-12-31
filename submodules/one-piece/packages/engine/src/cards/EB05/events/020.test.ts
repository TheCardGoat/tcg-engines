import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-020 My name is Shirahoshi!!", () => {
  test("FAQ — can rest Leader Shirahoshi on the first turn and draw two", () => {
    const south = OnePieceTestEngine.create(
      {
        leaderCardId: "OP11-022",
        hand: ["EB05-020"],
        activeDon: 1,
        deck: ["EB05-003", "EB05-041", "EB05-015"],
      },
      {},
      { turnNumber: 1, firstPlayer: "south" },
    ).asSouth();
    south.play("EB05-020");
    south.acceptOptional();
    expect(south.view().players.south.leader.rested).toBe(true);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["EB05-003", "EB05-041"]);
    expect(south.view().players.south.restedDon).toBe(1);
  });

  test("another Leader cannot pay even if a Character is named Shirahoshi", () => {
    const south = OnePieceTestEngine.create({
      character: ["EB05-014"],
      hand: ["EB05-020"],
      activeDon: 1,
    }).asSouth();
    south.play("EB05-020");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.leader.rested).toBe(false);
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
    expect(south.view().players.south.deckCount).toBe(10);
  });

  test("declining leaves Shirahoshi active without drawing", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP11-022",
      hand: ["EB05-020"],
      activeDon: 1,
    }).asSouth();
    south.play("EB05-020");
    south.declineOptional();
    expect(south.view().players.south.leader.rested).toBe(false);
    expect(south.view().players.south.deckCount).toBe(10);
  });
});
