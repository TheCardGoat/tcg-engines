import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-006 Portgas.D.Ace", () => {
  test("Ace reduces one opposing Character by 3000 for the turn then blocks it on the next turn", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST37-006"], activeDon: 8 },
      { character: ["ST37-004", "ST37-011"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("ST37-006");
    south.chooseTargets("ST37-004");
    expect(
      south
        .view()
        .players.north.characters.slice(0, 2)
        .map((c) => c?.power),
    ).toEqual([3000, 8000]);
    south.endTurn();
    expect(north.view().players.north.characters[0]?.power).toBe(6000);
    north.attack("ST37-004", south.leader());
    south.chooseBlocker("ST37-006");
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    expect(south.view().players.south.lifeCount).toBe(4);
  });
  test("choosing no target preserves the opponent's power", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["ST37-006"], activeDon: 8 },
      { character: ["ST37-004"] },
    ).asSouth();
    south.play("ST37-006");
    south.chooseNoTargets();
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });
});
