import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-005 Kung Fu Jugon", () => {
  test("counts only its controller's Kung Fu Jugon cards during that player's turn", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-005", "OP04-005"], character: ["OP18-003"], activeDon: 4 },
      { character: ["OP18-005"] },
    ).asSouth();
    south.play("OP18-005");
    expect(south.view().players.south.characters[1]?.power).toBe(1000);
    expect(south.view().players.north.characters[0]?.power).toBe(0);
    south.play("OP04-005");
    expect(south.view().players.south.characters[1]?.power).toBe(2000);
    south.endTurn();
    expect(south.view().players.south.characters[1]?.power).toBe(0);
    expect(south.view().players.north.characters[0]?.power).toBe(1000);
  });

  test("a single copy on an otherwise empty field counts itself", () => {
    const south = OnePieceTestEngine.create({ hand: ["OP18-005"], activeDon: 1 }).asSouth();
    south.play("OP18-005");
    expect(south.view().players.south.characters[0]?.power).toBe(1000);
  });

  test("excludes an opposing Leader with every name and cards outside the field", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-005", "OP04-005"], trash: ["OP04-005"], activeDon: 1 },
      { leaderCardId: "EVENT-LEADER-MONKEY-D-LUFFY" },
    ).asSouth();
    south.play("OP18-005");
    expect(south.view().players.south.characters[0]?.power).toBe(1000);
  });

  test("a Leader with every name counts as another Kung Fu Jugon", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "EVENT-LEADER-MONKEY-D-LUFFY",
      hand: ["OP18-005"],
      activeDon: 1,
    }).asSouth();
    south.play("OP18-005");
    expect(south.view().players.south.characters[0]?.power).toBe(2000);
  });
});
