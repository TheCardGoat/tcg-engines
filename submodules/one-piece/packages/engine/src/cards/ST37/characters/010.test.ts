import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-010 Koza", () => {
  test("On Play draws before the controller chooses which card to trash", () => {
    const south = OnePieceTestEngine.create({
      hand: ["ST37-010", "ST37-004"],
      deck: ["ST37-006", "ST37-008"],
      activeDon: 2,
    }).asSouth();
    south.play("ST37-010");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["ST37-004", "ST37-006"]);
    south.trashFromHand("ST37-006");
    expect(south.view().players.south.hand[0]?.cardId).toBe("ST37-004");
    expect(south.view().players.south.trash[0]?.cardId).toBe("ST37-006");
  });
  test("the opponent chooses their own discard after Koza loses a battle", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST37-004", "ST37-006"] },
      { character: [{ cardId: "ST37-010", rested: true }] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), "ST37-010");
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-010");
    expect(north.hasPendingChoice()).toBe(false);
    south.trashFromHand("ST37-004");
    expect(south.view().players.south.hand[0]?.cardId).toBe("ST37-006");
    expect(south.view().players.south.trash[0]?.cardId).toBe("ST37-004");
  });
});
