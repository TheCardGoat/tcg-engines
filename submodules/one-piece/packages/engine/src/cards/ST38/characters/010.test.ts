import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-010 Mr.2.Bon.Kurei(Bentham)", () => {
  test("a K.O. plays a cost-five Baroque Works Character from hand and excludes Events and expensive allies", () => {
    const engine = OnePieceTestEngine.create(
      {
        character: ["ST38-010"],
        hand: ["ST38-002", "OP02-064", "ST38-013", "ST38-015", "OP18-073"],
      },
      { hand: ["OP18-115"], activeDon: 4 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const ally = south.findInZone("hand", "ST38-002");
    north.play("OP18-115");
    north.chooseTargets("ST38-010");
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Baroque Works hand selection");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      ally,
      south.findInZone("hand", "OP02-064"),
    ]);
    south.choosePlay(ally);
    expect(south.findOnField("ST38-002")).toBe(ally);
    expect(south.view().players.south.handCount).toBe(4);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-010"]);
  });
});
