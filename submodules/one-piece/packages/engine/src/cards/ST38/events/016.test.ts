import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-016 Do You Realize Who I Am?!", () => {
  test("rests one additional DON!! to recover any Baroque Works card, including the paid Event", () => {
    const south = OnePieceTestEngine.create({
      hand: ["ST38-016"],
      activeDon: 2,
      trash: ["OP02-064", "ST38-015", "OP18-073"],
    }).asSouth();
    const event = south.findInZone("hand", "ST38-016");
    south.play("ST38-016");
    south.acceptOptional();
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Baroque Works trash selection");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findInZone("trash", "OP02-064"),
      south.findInZone("trash", "ST38-015"),
      event,
    ]);
    south.chooseTargets(event);
    expect(south.findInZone("hand", "ST38-016")).toBe(event);
    expect(south.view().players.south.restedDon).toBe(2);
  });
  test("declining keeps one DON!! active and the Event in trash", () => {
    const south = OnePieceTestEngine.create({
      hand: ["ST38-016"],
      activeDon: 2,
      trash: ["ST38-002"],
    }).asSouth();
    south.play("ST38-016");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-002", "ST38-016"]);
  });
  test("the Counter itself brings nine cards in trash to ten before giving 4000 power", () => {
    const engine = OnePieceTestEngine.create(
      {
        hand: ["ST38-016", "ST38-014"],
        activeDon: 1,
        trash: 9,
        character: [{ cardId: "ST38-004", rested: true }],
      },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", "ST38-004");
    south.chooseCounter("ST38-016");
    south.chooseTargets("ST38-004");
    expect(south.view().players.south.characters[0]?.power).toBe(9000);
    south.chooseCounter();
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
    expect(south.view().players.south.trash).toHaveLength(10);
  });
  test("nine cards including the Counter are below the threshold", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST38-016"], activeDon: 1, trash: 8, life: 3 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", south.leader());
    south.chooseCounter("ST38-016");
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.view().players.south.trash).toHaveLength(9);
  });
});
