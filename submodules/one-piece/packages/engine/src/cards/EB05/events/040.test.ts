import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-040 You Need Me, Don't You?!!♡", () => {
  test("a Donquixote Pirates Leader returns an active DON!! before drawing three and trashing one", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP01-060",
      activeDon: 1,
      restedDon: 2,
      donDeckCount: 7,
      hand: ["EB05-040"],
      deck: ["EB05-003", "EB05-015", "EB05-026", "EB05-041"],
    }).asSouth();
    south.play("EB05-040");
    south.acceptOptional();
    expect(south.view().players.south.activeDon).toBe(0);
    expect(south.view().players.south.restedDon).toBe(2);
    expect(south.view().players.south.donDeckCount).toBe(8);
    expect(south.view().players.south.handCount).toBe(3);
    south.trashFromHand("EB05-015");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["EB05-003", "EB05-026"]);
  });

  test("a rested DON!! cannot pay for Main", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP01-060",
      restedDon: 1,
      hand: ["EB05-040"],
    }).asSouth();
    south.play("EB05-040");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.restedDon).toBe(1);
    expect(south.view().players.south.deckCount).toBe(10);
  });

  test("a non-Donquixote Leader can pay first but does not draw", () => {
    const south = OnePieceTestEngine.create({
      activeDon: 1,
      donDeckCount: 9,
      hand: ["EB05-040"],
    }).asSouth();
    south.play("EB05-040");
    south.acceptOptional();
    expect(south.view().players.south.donDeckCount).toBe(10);
    expect(south.view().players.south.deckCount).toBe(10);
  });

  test("declining keeps the active DON!! and skips the draw and discard", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP01-060",
      activeDon: 1,
      hand: ["EB05-040"],
    }).asSouth();
    south.play("EB05-040");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.deckCount).toBe(10);
  });

  test("Counter grants +2000 for the battle without a DON!! payment", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-032"] },
      { hand: ["EB05-040", "EB05-003"] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("EB05-032", north.leader());
    north.chooseCounter("EB05-040");
    expect(north.view().players.north.leader.power).toBe(7000);
    north.chooseCounter();
    expect(north.view().players.north.leader.power).toBe(5000);
    expect(north.view().players.north.lifeCount).toBe(4);
  });
});
