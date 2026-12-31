import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-011 Mr.3(Galdino)", () => {
  test("draws before the hand discard, so the newly drawn card is eligible", () => {
    const south = OnePieceTestEngine.create({
      hand: ["ST38-011", "ST38-014"],
      activeDon: 3,
      deck: ["ST38-002", "ST38-008"],
    }).asSouth();
    const card = south.findInZone("deck", "ST38-002");
    south.play("ST38-011");
    expect(south.findInZone("hand", "ST38-002")).toBe(card);
    south.trashFromHand(card);
    expect(south.findInZone("trash", "ST38-002")).toBe(card);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["ST38-014"]);
  });
  test("On K.O. removes only an opposing Character costing two or less", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "ST38-011", rested: true }, "OP18-092"] },
      { character: ["OP18-053", "OP18-063"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), "ST38-011");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-two opposing target");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-053")]);
    south.chooseTargets("OP18-053");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-053"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-011"]);
  });
});
