import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-112 Yamakaji", () => {
  test("blocks a Leader attack and cannot block again while rested", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-112"], life: 3 },
      { character: ["OP18-062"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("OP18-112");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    north.attack("OP18-062", south.leader());
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-112");
  });
});
