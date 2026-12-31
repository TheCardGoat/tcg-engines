import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-009 Fight and Die with Me!!!", () => {
  test("boosts all allied Characters with at most 4000 base power through the opponent's next End Phase", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-003", "EB05-041", "EB05-032"], hand: ["EB05-009"], activeDon: 2 },
      { character: ["EB05-041"] },
    );
    const south = engine.asSouth();
    south.attachDon("EB05-041");
    south.play("EB05-009");
    expect(
      south
        .view()
        .players.south.characters.slice(0, 3)
        .map((c) => c?.power),
    ).toEqual([4000, 6000, 6000]);
    expect(south.view().players.north.characters[0]?.power).toBe(4000);
    south.endTurn();
    expect(south.view().players.south.characters[1]?.power).toBe(5000);
    engine.asNorth().endTurn();
    expect(south.view().players.south.characters[1]?.power).toBe(4000);
  });

  test("Counter adds 3000 to the Leader only for this battle", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-015"] },
      { activeDon: 1, hand: ["EB05-009", "EB05-003"] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("EB05-015", north.leader());
    north.chooseCounter("EB05-009");
    expect(north.view().players.north.leader.power).toBe(8000);
    north.chooseCounter();
    expect(north.view().players.north.leader.power).toBe(5000);
    expect(north.view().players.north.lifeCount).toBe(4);
  });
});
