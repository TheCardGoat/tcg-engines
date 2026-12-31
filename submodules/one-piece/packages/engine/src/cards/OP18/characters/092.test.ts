import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-092 Roronoa Zoro", () => {
  test("an opposing high-cost Character boosts power while ten cards in trash grant Rush", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-092"], activeDon: 2, trash: 10 },
      { character: ["OP18-086"], life: 3 },
    ).asSouth();
    south.play("OP18-092");
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
    south.attack("OP18-092", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(2);
  });
  test("a friendly high-cost Character boosts power but nine cards in trash do not grant Rush", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-092"],
      activeDon: 2,
      trash: 9,
      character: ["OP18-087"],
    }).asSouth();
    south.play("OP18-092");
    expect(south.view().players.south.characters[1]?.power).toBe(5000);
    south.expectFailure({
      type: "declareAttack",
      attackerId: south.findOnField("OP18-092"),
      targetId: south.opponentLeader(),
    });
  });
  test("Rush alone allows the attack but grants no power", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-092"], activeDon: 2, trash: 10 },
      { life: 3 },
    ).asSouth();
    south.play("OP18-092");
    south.attack("OP18-092", south.opponentLeader());
    expect(south.view().players.south.characters[0]?.power).toBe(2000);
    expect(south.view().players.north.lifeCount).toBe(3);
  });
});
