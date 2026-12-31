import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-007 Miss.MerryChristmas(Drophy)", () => {
  test("blocks a Leader attack and draws at four hand cards on K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST38-007"], life: 3, hand: 4, deck: ["ST38-002", "ST38-003"] },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("ST38-007");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-007"]);
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("ST38-002");
  });
  test("the Leader draw resolves first and puts four hand cards over the threshold", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "ST38-001",
      character: ["ST38-007"],
      hand: 4,
      deck: ["ST38-003", "ST38-002", "ST38-014"],
    }).asSouth();
    south.activateMain("ST38-001");
    south.acceptOptional();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-007"]);
    expect(south.view().players.south.handCount).toBe(5);
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("ST38-003");
    expect(south.view().players.south.deckCount).toBe(2);
  });
  test("starting at three hand cards allows both draws", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "ST38-001",
      character: ["ST38-007"],
      hand: 3,
      deck: ["ST38-003", "ST38-002", "ST38-014"],
    }).asSouth();
    south.activateMain("ST38-001");
    south.acceptOptional();
    expect(
      south
        .view()
        .players.south.hand.slice(-2)
        .map((c) => c.cardId),
    ).toEqual(["ST38-003", "ST38-002"]);
  });
});
