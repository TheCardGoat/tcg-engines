import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-106 Doberman", () => {
  test("Double Attack deals two damage and processes the first Life Trigger before the second card", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-106"] },
      { life: ["OP18-094", "OP18-073", "OP18-090"], deck: ["OP18-067", "OP18-062"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack("OP18-106", north.leader());
    north.activateLifeTrigger();
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual(["OP18-067", "OP18-073"]);
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-094"]);
    expect(north.view().players.north.lifeCount).toBe(1);
    expect(north.view().battle).toBeNull();
  });
});
