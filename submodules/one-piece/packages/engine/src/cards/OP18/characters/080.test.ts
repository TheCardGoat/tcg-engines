import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-080 Van Augur", () => {
  test("draws only on the first Marshall.D.Teach Leader discard each turn", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP09-081",
      character: ["OP18-080"],
      hand: ["OP18-073"],
      deck: ["OP18-062", "OP18-090", "OP18-067"],
    }).asSouth();
    south.activateMain("OP09-081");
    south.acceptOptional();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-062"]);
    south.activateMain("OP09-081");
    south.acceptOptional();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-073", "OP18-062"]);
    expect(south.view().players.south.handCount).toBe(0);
  });
  test("a second Van Augur prevents either from drawing", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP09-081",
      character: ["OP18-080", "OP18-080"],
      hand: ["OP18-073"],
    }).asSouth();
    south.activateMain("OP09-081");
    south.acceptOptional();
    expect(south.view().players.south.handCount).toBe(0);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
  });
  test("a different Leader's discard is not Teach's effect", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-079",
      character: ["OP18-080"],
      activeDon: 2,
      hand: ["OP18-102"],
    }).asSouth();
    south.activateMain("OP18-079");
    south.acceptOptional();
    south.chooseAmount(0, "effectAddToLifeFromDeck");
    expect(south.view().players.south.handCount).toBe(0);
  });
  test("On K.O. draws one independently of the Leader or turn", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "OP18-080", rested: true }], deck: ["OP18-090", "OP18-062"] },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), "OP18-080");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-080"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-090"]);
  });
});
