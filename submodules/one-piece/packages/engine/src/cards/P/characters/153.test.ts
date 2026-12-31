import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("P-153 Portgas.D.Ace", () => {
  test("Ace lowers only two chosen opposing Characters by 3000 until the end of the turn", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["P-153"], character: ["OP13-013"], activeDon: 6 },
      { character: ["ST37-004", "ST37-008", "OP18-035"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("P-153");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing power reduction targets");
    expect(step).toMatchObject({ min: 0, max: 2 });
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      north.findOnField("ST37-004"),
      north.findOnField("ST37-008"),
      north.findOnField("OP18-035"),
    ]);
    south.chooseTargets("ST37-004", "OP18-035");
    expect(
      north
        .view()
        .players.north.characters.slice(0, 3)
        .map((c) => c?.power),
    ).toEqual([3000, 4000, 2000]);
    expect(north.view().players.north.leader.power).toBe(5000);
    expect(south.view().players.south.characters[1]?.power).toBe(8000);
    south.endTurn();
    expect(
      north
        .view()
        .players.north.characters.slice(0, 3)
        .map((c) => c?.power),
    ).toEqual([6000, 4000, 5000]);
  });
  test("choosing zero targets leaves both opposing Characters at full power", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["P-153"], activeDon: 6 },
      { character: ["ST37-004", "OP18-035"] },
    ).asSouth();
    south.play("P-153");
    south.chooseNoTargets();
    expect(
      south
        .view()
        .players.north.characters.slice(0, 2)
        .map((c) => c?.power),
    ).toEqual([6000, 5000]);
    expect(south.view().players.south.restedDon).toBe(6);
    expect(south.hasPendingChoice()).toBe(false);
  });
});
