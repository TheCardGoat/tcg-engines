import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-042 Shinobu", () => {
  test("draws two first and allows the player to discard a new card and an old card", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-042", "EB05-003"],
      activeDon: 4,
      deck: ["EB05-015", "EB05-041", "EB05-032"],
    }).asSouth();
    south.play("EB05-042");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual([
      "EB05-003",
      "EB05-015",
      "EB05-041",
    ]);
    expect(south.pendingDecision("effectTrashFromHandSelection").steps[0]).toMatchObject({
      kind: "selectEntity",
      min: 2,
      max: 2,
    });
    south.trashFromHand("EB05-003", "EB05-041");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["EB05-015"]);
    expect(new Set(south.view().players.south.trash.map((c) => c.cardId))).toEqual(
      new Set(["EB05-003", "EB05-041"]),
    );
  });

  test("an empty hand after play forces both new cards into trash", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-042"],
      activeDon: 4,
      deck: ["EB05-015", "EB05-041", "EB05-032"],
    }).asSouth();
    south.play("EB05-042");
    expect(south.view().players.south.handCount).toBe(0);
    expect(new Set(south.view().players.south.trash.map((c) => c.cardId))).toEqual(
      new Set(["EB05-015", "EB05-041"]),
    );
  });
});
