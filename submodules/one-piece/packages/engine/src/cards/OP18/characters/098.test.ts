import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-098 Onigumo", () => {
  test("bypasses an active Blocker that can still block the following attack", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-098", "OP18-073"] },
      { character: ["OP18-112"], life: ["OP18-065", "OP18-073"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack("OP18-098", north.leader());
    expect(north.view().players.north.lifeCount).toBe(1);
    expect(north.view().players.north.characters[0]?.rested).toBe(false);
    south.attack("OP18-073", north.leader());
    north.chooseBlocker("OP18-112");
    expect(north.view().players.north.lifeCount).toBe(1);
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-112"]);
  });
});
