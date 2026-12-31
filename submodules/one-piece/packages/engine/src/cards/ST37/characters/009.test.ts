import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-009 Igaram", () => {
  test("Igaram can replace his own return to hand by going to the bottom of the deck", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057"], activeDon: 4 },
      { character: ["ST37-009"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const igaram = north.findOnField("ST37-009");
    south.play("OP18-057");
    south.chooseTargets(igaram);
    north.chooseOption("effectRemovalReplacement", "yes");
    expect(north.view().players.north.handCount).toBe(0);
    expect(north.view().players.north.deckCount).toBe(11);
    // The bottom of the opponent's deck is private.
    expect(engine.getState().players.north.deck.at(-1)).toBe(igaram);
  });
  test("one replacement protects the Alabasta group in a simultaneous K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP01-091", hand: ["OP01-094"], activeDon: 10 },
      { character: ["ST37-009", "ST37-004", "OP13-013"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const igaram = north.findOnField("ST37-009");
    south.play("OP01-094");
    south.acceptOptional();
    north.acceptKoReplacement();
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP13-013"]);
    expect(north.view().players.north.characters[1]?.cardId).toBe("ST37-004");
    expect(north.view().players.north.deckCount).toBe(11);
    expect(engine.getState().players.north.deck.at(-1)).toBe(igaram);
  });
  test("declining the replacement lets the chosen Character return to hand", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057"], activeDon: 4 },
      { character: ["ST37-009", "ST37-004"] },
    );
    const north = engine.asNorth();
    engine.asSouth().play("OP18-057");
    engine.asSouth().chooseTargets("ST37-004");
    north.chooseOption("effectRemovalReplacement", "no");
    expect(north.view().players.north.characters[0]?.cardId).toBe("ST37-009");
    expect(north.view().players.north.hand[0]?.cardId).toBe("ST37-004");
  });
  test("a battle K.O. cannot be replaced", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { character: ["ST37-009", { cardId: "ST37-008", rested: true }] },
    );
    engine.asSouth().attack(engine.asSouth().leader(), "ST37-008");
    expect(engine.asNorth().view().players.north.trash[0]?.cardId).toBe("ST37-008");
    expect(engine.asNorth().view().players.north.deckCount).toBe(10);
  });
});
