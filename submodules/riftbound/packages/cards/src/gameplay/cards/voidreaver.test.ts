import { describe, expect, it } from "vitest";

import {
  voidreaver,
  small,
  unit,
  big,
  setup,
  settle,
  fight,
  attack,
} from "../testing/xp-abilities.ts";

describe("Voidreaver", () => {
  it("gains one XP per won combat even with multiple surviving friendly units", () => {
    const game = setup(
      { legend: voidreaver, board: [{ cardId: unit }, { cardId: big }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    attack(game, [game.id("p1", unit, "board"), game.id("p1", big)]);
    fight(game);
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("can spend one XP to buff an enemy unit", () => {
    const game = setup({ legend: voidreaver, xp: 1 }, { board: [{ cardId: small }] });
    const id = game.id("p2", small),
      legend = game.id("p1", voidreaver);
    game.playerOne.activate(legend, 0, { targets: [[id]] });
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
    expect(game.state.cards[legend].ready).toBe(false);
    expect(game.state.players.p1.xp).toBe(0);
  });
  it("spends two XP to move an exhausted battlefield unit to base", () => {
    const game = setup({
      legend: voidreaver,
      xp: 2,
      board: [{ cardId: small, ready: false, location: "battlefield:0" }],
    });
    const id = game.id("p1", small);
    game.playerOne.activate(game.id("p1", voidreaver), 1, { targets: [[id]] });
    settle(game);
    expect(game.state.cards[id]).toMatchObject({ location: "p1:base", ready: false });
    expect(game.state.events).toContainEqual(expect.objectContaining({ type: "moved", card: id }));
    expect(game.state.players.p1.xp).toBe(0);
  });
  it("cannot choose a ready unit for its move ability", () => {
    const game = setup({
      legend: voidreaver,
      xp: 2,
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", voidreaver),
      ability: 1,
      targets: [[game.id("p1", small)]],
    });
  });
});
