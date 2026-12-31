import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-054 Mr.8 & Ms. Monday", () => {
  test("one hand card saves a Former Baroque Works Character once even with more payments available", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057", "OP18-057"], activeDon: 8 },
      { character: ["OP18-054", "OP18-047"], hand: ["OP18-035", "OP18-003"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-057");
    south.chooseTargets("OP18-047");
    north.chooseOption("effectRemovalReplacement", "yes");
    north.trashFromHand("OP18-035");
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-035");
    expect(north.view().players.north.characters[1]?.cardId).toBe("OP18-047");
    south.play("OP18-057");
    south.chooseTargets("OP18-047");
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual(["OP18-003", "OP18-047"]);
    expect(north.hasPendingChoice()).toBe(false);
  });
  test("can protect itself on the opposing turn and retains the DON!! power bonus", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-054"], activeDon: 1, hand: ["OP18-003"] },
      { hand: ["OP18-057"], activeDon: 2 },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attachDon("OP18-054");
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
    south.endTurn();
    north.play("OP18-057");
    north.chooseTargets("OP18-054");
    south.chooseOption("effectRemovalReplacement", "yes");
    expect(south.view().players.south.handCount).toBe(0);
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-003");
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
  });
  test("declining a removal replacement preserves the hand payment", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057"], activeDon: 4 },
      { character: ["OP18-054"], hand: ["OP18-035"] },
    );
    const north = engine.asNorth();
    engine.asSouth().play("OP18-057");
    engine.asSouth().chooseTargets("OP18-054");
    north.chooseOption("effectRemovalReplacement", "no");
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual(["OP18-035", "OP18-054"]);
    expect(north.view().players.north.trash).toHaveLength(0);
  });
});
