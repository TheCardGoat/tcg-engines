import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-011 Nefeltari Vivi", () => {
  test("the power bonus updates as Characters enter and requires both types", () => {
    const south = OnePieceTestEngine.create(
      {
        character: ["OP18-003", "OP18-025", "OP18-002"],
        hand: ["OP18-011", "OP18-010"],
        activeDon: 6,
      },
      { character: ["OP18-003"] },
    ).asSouth();
    south.play("OP18-011");
    south.play("OP18-010");
    expect(south.view().players.south.characters.map((c) => c?.power)).toEqual([
      7000, 0, 2000, 0, 6000,
    ]);
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });
  test("Vivi becomes a 6000-power Blocker for the opposing turn only", () => {
    const engine = OnePieceTestEngine.create({ character: ["OP18-011"] });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("OP18-011");
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    expect(south.view().players.south.lifeCount).toBe(4);
    north.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(0);
  });
});
