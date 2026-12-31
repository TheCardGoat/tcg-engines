import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-008 Roronoa Zoro", () => {
  test("one DON!! gives the printed bonus through the opposing turn and two do not double it", () => {
    const engine = OnePieceTestEngine.create({ character: ["ST37-008"], activeDon: 2 });
    const south = engine.asSouth();
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
    south.attachDon("ST37-008");
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
    south.attachDon("ST37-008");
    expect(south.view().players.south.characters[0]?.power).toBe(7000);
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
    engine.asNorth().endTurn();
    expect(south.view().players.south.characters[0]).toMatchObject({ attachedDon: 0, power: 4000 });
  });
});
