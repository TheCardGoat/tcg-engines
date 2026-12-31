import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-052 Mr.5 & Miss.Valentine", () => {
  test("plays up to cost three including Former Baroque Works and gets another 1000 power with DON!!", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-052", "OP18-047", "OP18-055", "OP18-050", "OP18-035", "OP18-057"],
      activeDon: 6,
    }).asSouth();
    south.play("OP18-052");
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Baroque Works play");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "OP18-047"),
      south.findInZone("hand", "OP18-055"),
    ]);
    south.choosePlay("OP18-047");
    expect(south.view().players.south.characters[1]?.cardId).toBe("OP18-047");
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
    south.attachDon("OP18-052");
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
  });
  test("the play can be declined", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-052", "OP18-047"],
      activeDon: 5,
    }).asSouth();
    south.play("OP18-052");
    south.chooseNoPlay();
    expect(south.view().players.south.hand[0]?.cardId).toBe("OP18-047");
    expect(south.view().players.south.characters.filter(Boolean)).toHaveLength(1);
  });
});
