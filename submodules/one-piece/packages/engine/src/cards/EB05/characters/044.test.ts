import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-044 Ms. Father's Day", () => {
  test("a Baroque Works Leader weakens the opposing Leader if an opposing Character's current cost is zero", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "OP01-062", hand: ["OP02-117", "EB05-044"], activeDon: 3 },
      { character: ["EB05-015"] },
    ).asSouth();
    south.play("OP02-117");
    south.chooseTargets("EB05-015");
    expect(south.view().players.north.characters[0]?.cost).toBe(0);
    south.play("EB05-044");
    expect(south.view().players.north.leader.power).toBe(4000);
    expect(south.view().players.south.leader.power).toBe(5000);
    south.endTurn();
    expect(south.view().players.north.leader.power).toBe(5000);
  });

  test("a cost 1 Character is insufficient", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "OP01-062", hand: ["EB05-044"], activeDon: 2 },
      { character: ["EB05-003"] },
    ).asSouth();
    south.play("EB05-044");
    expect(south.view().players.north.leader.power).toBe(5000);
  });

  test("a different Leader gets no effect even at cost zero", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP02-117", "EB05-044"], activeDon: 3 },
      { character: ["EB05-015"] },
    ).asSouth();
    south.play("OP02-117");
    south.chooseTargets("EB05-015");
    south.play("EB05-044");
    expect(south.view().players.north.characters[0]?.cost).toBe(0);
    expect(south.view().players.north.leader.power).toBe(5000);
  });
});
