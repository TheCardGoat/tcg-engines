import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-024 Little Sadi", () => {
  test("an Impel Down Leader grants +2 cost on the field and allows Little Sadi to block", () => {
    const engine = OnePieceTestEngine.create({
      leaderCardId: "OP02-071",
      hand: ["EB05-024"],
      activeDon: 1,
      life: 3,
    });
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.play("EB05-024");
    expect(south.view().players.south.characters[0]?.cost).toBe(3);
    expect(south.view().players.south.restedDon).toBe(1);
    south.endTurn();
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("EB05-024");
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB05-024");
    expect(south.view().players.south.lifeCount).toBe(3);
  });

  test("a Leader without the type grants neither the cost nor Blocker", () => {
    const engine = OnePieceTestEngine.create({ hand: ["EB05-024"], activeDon: 1, life: 3 });
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.play("EB05-024");
    expect(south.view().players.south.characters[0]?.cost).toBe(1);
    south.endTurn();
    north.attack(north.leader(), south.leader());
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
  });
});
