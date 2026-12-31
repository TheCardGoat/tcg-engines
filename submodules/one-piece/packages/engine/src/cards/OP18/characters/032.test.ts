import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-032 Buggy", () => {
  test("On Play freezes a rested 8000-power Character but excludes active and stronger cards", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-032"], activeDon: 5 },
      {
        character: [
          { cardId: "EB01-041", rested: true },
          { cardId: "EB04-013", rested: true },
          "OP18-035",
        ],
      },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-032");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing freeze targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("EB01-041")]);
    south.chooseTargets("EB01-041");
    south.endTurn();
    expect(
      north
        .view()
        .players.north.characters.slice(0, 3)
        .map((c) => c?.rested),
    ).toEqual([true, false, false]);
    north.endTurn();
    south.endTurn();
    expect(north.view().players.north.characters[0]?.rested).toBe(false);
  });
  test("On K.O. can freeze the attacking Character if it has no more than 8000 power", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB01-041", { cardId: "EB04-013", rested: true }] },
      { character: [{ cardId: "OP18-032", rested: true }] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack("EB01-041", "OP18-032");
    const step = north.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing K.O. freeze targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([south.findOnField("EB01-041")]);
    north.chooseTargets("EB01-041");
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    expect(south.view().players.south.characters[1]?.rested).toBe(false);
  });
});
