import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-046 Yamato", () => {
  test("with an opposing 8000 base power Character Yamato blocks at 8000", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-026"] },
      { character: ["EB05-046"], life: 3 },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    expect(north.view().players.north.characters[0]?.power).toBe(8000);
    south.attack(south.leader(), north.leader());
    north.chooseBlocker("EB05-046");
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
    expect(north.view().players.north.lifeCount).toBe(3);
  });

  test("7000 base power with attached DON!! grants neither Blocker nor extra power", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-015"], activeDon: 1 },
      { character: ["EB05-046"], life: 3 },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attachDon("EB05-015");
    expect(south.view().players.south.characters[0]?.power).toBe(8000);
    south.attack("EB05-015", north.leader());
    expect(north.view().players.north.characters[0]?.power).toBe(5000);
    expect(north.view().players.north.lifeCount).toBe(2);
  });

  test("FAQ — paying with the tenth trash card sets the Leader's base power to 7000 for the turn", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-032"] },
      { leaderCardId: "OP02-001", character: ["EB05-046"], trash: 9, hand: ["EB05-003"], life: 3 },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.acceptOptional();
    expect(north.view().players.north.trash).toHaveLength(10);
    expect(north.view().players.north.leader.power).toBe(7000);
    south.attack("EB05-032", north.leader());
    expect(north.view().players.north.lifeCount).toBe(3);
    south.endTurn();
    expect(north.view().players.north.leader.power).toBe(6000);
  });

  test("paying with only eight cards in trash gives no bonus", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { character: ["EB05-046"], trash: 8, hand: ["EB05-003"], life: 3 },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.acceptOptional();
    expect(north.view().players.north.trash).toHaveLength(9);
    expect(north.view().players.north.leader.power).toBe(5000);
    expect(north.view().players.north.lifeCount).toBe(2);
  });

  test("declining keeps the hand card and base power", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { character: ["EB05-046"], trash: 9, hand: ["EB05-003"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.declineOptional();
    expect(north.view().players.north.handCount).toBe(1);
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
