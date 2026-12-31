import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-026 Sanji", () => {
  test("Sanji can trash himself instead of returning another Straw Hat to hand", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057"], activeDon: 4 },
      { character: ["OP18-026", "OP18-010"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-057");
    south.chooseTargets("OP18-010");
    north.chooseOption("effectRemovalReplacement", "yes");
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-026");
    expect(north.view().players.north.characters[1]?.cardId).toBe("OP18-010");
    expect(north.view().players.north.handCount).toBe(0);
  });
  test("Sanji can also replace his own return to hand", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057"], activeDon: 4 },
      { character: ["OP18-026"] },
    );
    const north = engine.asNorth();
    engine.asSouth().play("OP18-057");
    engine.asSouth().chooseTargets("OP18-026");
    north.chooseOption("effectRemovalReplacement", "yes");
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-026");
    expect(north.view().players.north.handCount).toBe(0);
  });
  test("a different type cannot be saved and a Straw Hat's protection can be declined", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057", "OP18-057"], activeDon: 8 },
      { character: ["OP18-026", "OP18-010", "OP18-035"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-057");
    south.chooseTargets("OP18-035");
    expect(north.view().players.north.handCount).toBe(1);
    south.play("OP18-057");
    south.chooseTargets("OP18-010");
    north.chooseOption("effectRemovalReplacement", "no");
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual(["OP18-035", "OP18-010"]);
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP18-026");
  });
});
