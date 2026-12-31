import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-044 Mr.Beans & Miss.Katherina", () => {
  test("draws before choosing the discard, then gains an extra 1000 power with DON!!", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-044", "OP18-035"],
      deck: ["OP18-003", "OP18-006"],
      activeDon: 4,
    }).asSouth();
    south.play("OP18-044");
    const drawn = south.findInZone("hand", "OP18-003");
    south.trashFromHand(drawn);
    expect(south.view().players.south.trash[0]?.instanceId).toBe(drawn);
    expect(south.view().players.south.hand[0]?.cardId).toBe("OP18-035");
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
    south.attachDon("OP18-044");
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
  });
});
