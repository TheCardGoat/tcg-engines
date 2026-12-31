import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-089 Dorry", () => {
  test("becomes cost sixteen and lets the opponent choose their own discard after payment", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-089", "OP18-073"], activeDon: 4 },
      { hand: ["OP18-090", "OP18-067"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-089");
    south.acceptOptional();
    expect(south.view().players.south.characters[0]?.cost).toBe(16);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
    const step = north.pendingDecision("effectTrashFromHandSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected opponent hand choice");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      north.findInZone("hand", "OP18-090"),
      north.findInZone("hand", "OP18-067"),
    ]);
    north.trashFromHand("OP18-067");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-067"]);
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual(["OP18-090"]);
  });
  test("declining saves both hand cards", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-089", "OP18-073"], activeDon: 4 },
      { hand: ["OP18-090"] },
    ).asSouth();
    south.play("OP18-089");
    south.declineOptional();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-073"]);
    expect(south.view().players.north.handCount).toBe(1);
    expect(south.view().players.north.trash).toEqual([]);
  });
});
