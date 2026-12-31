import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-006 Miss.Valentine(Mikita)", () => {
  test("a Baroque Works Leader draws two after a battle K.O.", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "ST38-001",
        character: [{ cardId: "ST38-006", rested: true }],
        deck: ["ST38-002", "ST38-014", "ST38-003"],
      },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), "ST38-006");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-006"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["ST38-002", "ST38-014"]);
  });
  test("a different Leader gets no draw", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "ST38-006", rested: true }], deck: 4 },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), "ST38-006");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-006"]);
    expect(south.view().players.south.handCount).toBe(0);
    expect(south.view().players.south.deckCount).toBe(4);
  });
});
