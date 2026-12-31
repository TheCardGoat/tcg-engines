import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-003 Ms. All Sunday", () => {
  test("the opponent chooses which hand card to trash On Play", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST38-003"], activeDon: 5 },
      { hand: ["ST38-002", "ST38-014"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("ST38-003");
    north.trashFromHand("ST38-014");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["ST38-014"]);
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual(["ST38-002"]);
  });
  test("On K.O. plays a cost-five Former Baroque Works ally except Ms. All Sunday and reduces opposing power", () => {
    const engine = OnePieceTestEngine.create(
      {
        character: ["ST38-003"],
        hand: ["ST38-003", "OP02-064", "ST38-013", "ST38-015", "OP18-073"],
      },
      { hand: ["OP18-115"], activeDon: 4, character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.play("OP18-115");
    north.chooseTargets("ST38-003");
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Baroque Works hand selection");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([south.findInZone("hand", "OP02-064")]);
    south.choosePlay("OP02-064");
    south.chooseTargets("OP18-073");
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP02-064");
    expect(south.view().players.north.characters[0]?.power).toBe(5000);
    north.endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(7000);
  });
  test("choosing no Character still allows the power reduction", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST38-003"], hand: ["ST38-002"] },
      { hand: ["OP18-115"], activeDon: 4, character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.play("OP18-115");
    north.chooseTargets("ST38-003");
    south.chooseNoPlay();
    south.chooseTargets("OP18-073");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["ST38-002"]);
    expect(south.view().players.north.characters[0]?.power).toBe(5000);
  });
});
