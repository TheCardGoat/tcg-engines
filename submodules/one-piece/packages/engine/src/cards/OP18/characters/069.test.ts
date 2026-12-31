import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-069 Sodomu & Gomora", () => {
  test("returns a DON!! and rests the source to save a different Franky Family Character from battle", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-069", { cardId: "OP18-066", rested: true }], restedDon: 1 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", "OP18-066");
    south.chooseOption("battleKoReplacement", "yes");
    expect(south.view().players.south.restedDon).toBe(0);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    expect(south.view().players.south.characters[1]?.cardId).toBe("OP18-066");
  });
  test("can save itself from an effect K.O. by returning DON!! and resting", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-069"], activeDon: 1 },
      { hand: ["OP18-115"], activeDon: 4 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.play("OP18-115");
    north.chooseTargets("OP18-069");
    south.acceptKoReplacement();
    expect(south.view().players.south.characters[0]).toMatchObject({
      rested: true,
      cardId: "OP18-069",
    });
    expect(south.view().players.south.activeDon).toBe(0);
  });
  test("choosing a rested DON!! still rests the source before the effect K.O. ends", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-069", "OP18-066"], activeDon: 1, restedDon: 1 },
      { hand: ["OP18-115"], activeDon: 4 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.play("OP18-115");
    north.chooseTargets("OP18-066");
    south.acceptKoReplacement();
    south.choose("effectReturnDon", ["rested-don:0"]);
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.restedDon).toBe(0);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    expect(south.view().players.south.characters[1]?.cardId).toBe("OP18-066");
  });
  test.each([
    ["OP18-073", 1, false],
    ["OP18-066", 0, false],
    ["OP18-066", 1, true],
  ] as const)("cannot save %s with %i DON!! when rested is %s", (victim, activeDon, rested) => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "OP18-069", rested }, victim], activeDon },
      { hand: ["OP18-115"], activeDon: 4 },
      { activeSeat: "north" },
    );
    const north = engine.asNorth();
    north.play("OP18-115");
    north.chooseTargets(victim);
    expect(north.view().players.south.trash.map((c) => c.cardId)).toEqual([victim]);
    expect(north.view().players.south.activeDon).toBe(activeDon);
  });
});
