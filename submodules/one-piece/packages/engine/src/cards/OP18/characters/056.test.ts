import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-056 Mr.13 & Ms.Friday", () => {
  test("can put a different copy on the bottom, return its DON!! rested and let the opponent choose the discard", () => {
    const engine = OnePieceTestEngine.create(
      {
        character: [{ cardId: "OP18-056", attachedDon: 1 }, "OP18-047", "OP18-035"],
        hand: ["OP18-056"],
        activeDon: 3,
      },
      { hand: ["OP18-003", "OP18-035"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const old = south.findOnField("OP18-056"),
      source = south.findInZone("hand", "OP18-056");
    south.play("OP18-056");
    south.acceptOptional();
    const cost = south.pendingDecision("effectCostReturnCharacterToDeck").steps[0];
    if (cost?.kind !== "payCost") throw new Error("Missing Baroque Works payment");
    expect(cost.candidates.map((c) => c.ref.id)).toEqual([old, south.findOnField("OP18-047")]);
    south.choose("effectCostReturnCharacterToDeck", [old]);
    // Physical identity distinguishes two copies with the same name in a private deck.
    expect(engine.getState().players.south.deck.at(-1)).toBe(old);
    expect(south.view().players.south.restedDon).toBe(3);
    expect(south.findOnField("OP18-056")).toBe(source);
    north.trashFromHand("OP18-035");
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-035");
    south.attachDon(source);
    expect(south.view().players.south.characters[3]?.power).toBe(5000);
  });
  test("declining leaves both Characters and the opponent's hand intact", () => {
    const south = OnePieceTestEngine.create(
      { character: ["OP18-047"], hand: ["OP18-056"], activeDon: 2 },
      { hand: ["OP18-035"] },
    ).asSouth();
    south.play("OP18-056");
    south.declineOptional();
    expect(south.view().players.south.characters.filter(Boolean)).toHaveLength(2);
    expect(south.view().players.north.handCount).toBe(1);
    expect(south.view().players.south.deckCount).toBe(10);
  });
});
