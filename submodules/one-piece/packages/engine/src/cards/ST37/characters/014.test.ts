import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-014 Eyelashes", () => {
  test("Eyelashes can block as the only Character on the field", () => {
    const engine = OnePieceTestEngine.create({}, { character: ["ST37-014"] });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseBlocker("ST37-014");
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-014");
    expect(north.view().players.north.lifeCount).toBe(4);
  });
  test("another Character with multiple types including Alabasta still allows blocking", () => {
    const engine = OnePieceTestEngine.create({}, { character: ["ST37-014", "ST37-011"] });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseBlocker("ST37-014");
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-014");
    expect(north.view().players.north.lifeCount).toBe(4);
  });
  test("a Character without Alabasta prevents blocking", () => {
    const engine = OnePieceTestEngine.create({}, { character: ["ST37-014", "OP13-013"] });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.lifeCount).toBe(3);
    expect(north.view().players.north.characters[0]?.rested).toBe(false);
  });
});
