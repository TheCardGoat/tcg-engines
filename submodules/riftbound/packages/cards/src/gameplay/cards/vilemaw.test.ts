import { describe, expect, it } from "vitest";

import {
  vilemaw,
  small,
  unit,
  discipline,
  retreat,
  setup,
  fund,
  priority,
  settle,
  fight,
  attack,
  cast,
} from "../testing/ambush-costs-combat.ts";

describe("Vilemaw", () => {
  it("can Ambush to a battlefield with a friendly unit during combat", () => {
    const game = setup(
      { hand: [vilemaw], board: [{ cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    fund(game, vilemaw);
    attack(game, [game.id("p1", small)]);
    priority(game, "p1");
    const id = game.id("p1", vilemaw, "hand");
    game.playerOne.play(id, { location: "battlefield:0" });
    settle(game);
    expect(game.state.cards[id]).toMatchObject({ zone: "board", location: "battlefield:0" });
  });
  for (const enemyMight of [7, 8, 9])
    it(`compares current Might strictly against an enemy with ${enemyMight} Might`, () => {
      const game = setup(
        { board: [{ cardId: vilemaw }] },
        { board: [{ cardId: unit, buff: enemyMight - 4, location: "battlefield:0" }] },
      );
      const id = game.id("p1", vilemaw),
        enemy = game.id("p2", unit, "board");
      attack(game, [id]);
      fight(game);
      expect(game.state.cards[id].zone).toBe(enemyMight < 8 ? "board" : "trash");
      expect(game.state.cards[enemy].zone).toBe(enemyMight > 8 ? "board" : "trash");
    });
  it("keeps suppressing weaker enemies when stunned", () => {
    const prison = "ogn-050-298";
    const game = setup(
      { board: [{ cardId: vilemaw }] },
      { hand: [prison], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vilemaw),
      enemy = game.id("p2", unit, "board");
    attack(game, [id]);
    cast(game, prison, [[id]], "p2");
    settle(game);
    fight(game);
    expect(game.state.cards[id].zone).toBe("board");
    expect(game.state.cards[enemy].zone).toBe("board");
  });
  it("does not suppress units at another battlefield", () => {
    const game = setup(
      { board: [{ cardId: vilemaw, location: "battlefield:1" }, { cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", small);
    attack(game, [id]);
    fight(game);
    expect(game.state.cards[id].zone).toBe("trash");
  });
  it("recalculates suppression when an enemy's response raises its Might", () => {
    const game = setup(
      { board: [{ cardId: vilemaw }] },
      { hand: [discipline], board: [{ cardId: unit, buff: 3, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vilemaw),
      enemy = game.id("p2", unit, "board");
    attack(game, [id]);
    cast(game, discipline, [[enemy]], "p2");
    settle(game);
    fight(game);
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.cards[enemy].zone).toBe("board");
  });
  it("stops suppressing immediately after leaving the battlefield", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: vilemaw }, { cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vilemaw),
      ally = game.id("p1", small);
    attack(game, [id, ally]);
    cast(game, retreat, [[id]]);
    settle(game);
    fight(game);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.cards[ally].zone).toBe("trash");
  });
  it("does not prevent fight damage outside combat", () => {
    const clash = "unl-110-219";
    const game = setup(
      { hand: [clash], board: [{ cardId: vilemaw }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vilemaw),
      enemy = game.id("p2", unit, "board");
    cast(game, clash, [[id], [enemy]]);
    settle(game);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "damage", card: id, amount: 4, source: enemy }),
    );
  });
  it("draws for holding, but not conquering", () => {
    const game = setup({ board: [{ cardId: vilemaw }] });
    attack(game, [game.id("p1", vilemaw)]);
    fight(game);
    expect(game.state.players.p1.hand).toHaveLength(0);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
});
