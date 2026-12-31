import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-019 Quack!!!", () => {
  test("Main works with no friendly Characters and expires on turn handoff", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-019"], activeDon: 1 },
      { character: ["OP18-003"] },
    ).asSouth();
    south.play("OP18-019");
    south.chooseTargets("OP18-003");
    expect(south.view().players.north.characters[0]?.power).toBe(3000);
    south.endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });
  test("the condition uses base power even after a Character reaches 7000 with DON!!", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-019"], activeDon: 2, character: ["OP18-003"] },
      { character: ["OP18-035"] },
    );
    const south = engine.asSouth();
    south.attachDon("OP18-003");
    expect(south.view().players.south.characters[0]?.power).toBe(7000);
    south.play("OP18-019");
    south.chooseTargets("OP18-035");
    expect(south.view().players.north.characters[0]?.power).toBe(2000);
  });
  test("a Character with 7000 base power prevents the reduction", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-019"], activeDon: 1, character: ["OP18-016"] },
      { character: ["OP18-003"] },
    ).asSouth();
    south.play("OP18-019");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });
  test("Counter gives 3000 power for one battle regardless of the Main condition", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-016"] },
      { hand: ["OP18-019", "OP18-003"], activeDon: 1, character: ["OP18-016"] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP18-016", north.leader());
    north.chooseCounter("OP18-019");
    expect(north.view().players.north.leader.power).toBe(8000);
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(4);
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
