import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-045 Mr.Prince", () => {
  test("each full group of five Events in trash grants 1000 power", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-045"],
      trash: ["OP18-019", "OP18-019", "OP18-019", "OP18-019", "OP18-035"],
      hand: ["OP18-057"],
      activeDon: 1,
    }).asSouth();
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
    south.play("OP18-057");
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
  });
  test("ten Events count twice while an unrelated card does not count", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-045"],
      activeDon: 3,
      trash: [
        "OP18-019",
        "OP18-019",
        "OP18-019",
        "OP18-019",
        "OP18-018",
        "OP18-018",
        "OP18-018",
        "OP18-018",
        "OP18-038",
        "OP18-038",
        "OP18-035",
      ],
    }).asSouth();
    south.play("OP18-045");
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
  });
  test("a Sanji Counter recognizes Mr. Prince by his alternate name", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-016"] },
      {
        hand: ["EB04-029", "OP18-035"],
        activeDon: 1,
        character: [{ cardId: "OP18-045", rested: true }, "OP18-003"],
      },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP18-016", "OP18-045");
    north.chooseCounter("EB04-029");
    north.acceptOptional();
    const step = north.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Sanji target");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-045")]);
    north.chooseTargets("OP18-045");
    expect(north.view().players.north.characters[0]).toMatchObject({
      name: "Mr.Prince",
      power: 4000,
    });
  });
});
