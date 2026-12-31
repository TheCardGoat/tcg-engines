import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-028 Boa Hancock", () => {
  test("FAQ — at nine cards the opponent selects the four cards to trash", () => {
    const hand = [
      "EB05-003",
      "EB05-009",
      "EB05-015",
      "EB05-026",
      "EB05-032",
      "EB05-041",
      "EB05-058",
      "EB05-029",
      "EB05-008",
    ];
    const engine = OnePieceTestEngine.create({ hand: ["EB05-028"], activeDon: 4 }, { hand });
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.play("EB05-028");
    expect(south.hasPendingChoice()).toBe(false);
    const discard = north.pendingDecision("effectTrashFromHandSelection").steps[0];
    expect(discard).toMatchObject({ kind: "selectEntity", min: 4, max: 4 });
    const selected = ["EB05-009", "EB05-032", "EB05-026", "EB05-008"];
    north.trashFromHand(...selected);
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual(
      hand.filter((c) => !selected.includes(c)),
    );
    expect(new Set(south.view().players.north.trash.map((c) => c.cardId))).toEqual(
      new Set(selected),
    );
    expect(south.view().players.north.handCount).toBe(5);
  });

  test("eight cards do not trigger a discard", () => {
    const south = OnePieceTestEngine.create(
      { activeDon: 4, hand: ["EB05-028"] },
      { hand: 8 },
    ).asSouth();
    south.play("EB05-028");
    expect(south.view().players.north.handCount).toBe(8);
    expect(south.view().players.north.trash).toHaveLength(0);
    expect(south.view().prompts).toHaveLength(0);
  });
});
