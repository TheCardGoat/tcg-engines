import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-012 Camie", () => {
  test("rests one cost 6 opposing Character and excludes a cost 7 Character", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["EB05-012"], activeDon: 3, character: ["EB05-003"] },
      { character: ["EB01-041", "EB05-026"] },
    );
    const south = engine.asSouth();
    south.play("EB05-012");
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Camie's rest choice");
    expect(pick).toMatchObject({ min: 0, max: 1 });
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      engine.asNorth().findOnField("EB01-041"),
    ]);
    south.chooseTargets("EB01-041");
    expect(south.view().players.north.characters[0]?.rested).toBe(true);
    expect(south.view().players.north.characters[1]?.rested).toBe(false);
  });

  test("may choose no Character", () => {
    const south = OnePieceTestEngine.create(
      { activeDon: 3, hand: ["EB05-012"] },
      { character: ["EB01-041"] },
    ).asSouth();
    south.play("EB05-012");
    south.chooseNoTargets();
    expect(south.view().players.north.characters[0]?.rested).toBe(false);
  });
});
