import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";
import { validateDeckForFormat } from "@tcg/op-cards";

describe("OP18-093 Sleeptids", () => {
  test("the standard deck copy exception applies to Sleeptids alone", () => {
    const leader = { cardId: "OP18-079", quantity: 1 };
    expect(
      validateDeckForFormat("standard", [leader, { cardId: "OP18-093", quantity: 50 }]).valid,
    ).toBe(true);
    expect(
      validateDeckForFormat("standard", [
        leader,
        { cardId: "OP18-093", quantity: 45 },
        { cardId: "OP18-092", quantity: 5 },
      ]).valid,
    ).toBe(false);
  });
  test("blocks a Leader attack and is K.O.'d instead of taking Life damage", () => {
    const engine = OnePieceTestEngine.create({ hand: ["OP18-093"], activeDon: 9, life: 3 });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-093");
    south.endTurn();
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("OP18-093");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-093"]);
  });
});
