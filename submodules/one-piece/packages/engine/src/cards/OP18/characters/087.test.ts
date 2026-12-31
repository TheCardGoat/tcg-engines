import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-087 Stansen", () => {
  test("uses current cost for every friendly Character, including itself, and ignores opposing costs", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-087", "OP18-086", "OP18-102"], activeDon: 10 },
      { character: ["OP18-067"] },
    ).asSouth();
    south.play("OP18-087");
    expect(south.view().players.south.characters[0]).toMatchObject({ cost: 15, power: 6000 });
    south.play("OP18-086");
    expect(south.view().players.south.characters[1]?.cost).toBe(15);
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
    south.play("OP18-102");
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
  });
  test("the power bonus returns immediately when the only cheaper Character leaves", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-087", "OP18-102"] },
      { hand: ["OP18-115"], activeDon: 4 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
    north.play("OP18-115");
    north.chooseTargets("OP18-102");
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
  });
});
