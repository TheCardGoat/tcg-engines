import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-104 Strawberry", () => {
  test("Banish trashes the damaged Life card and prevents its Trigger from opening", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-104"] },
      { life: ["OP18-094", "OP18-067"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const top = north.findInZone("life", "OP18-094");
    south.attack("OP18-104", north.leader());
    expect(north.findInZone("trash", "OP18-094")).toBe(top);
    expect(north.view().players.north.lifeCount).toBe(1);
    expect(north.view().players.north.handCount).toBe(0);
    expect(north.hasPendingChoice()).toBe(false);
  });
});
