import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions, might, keyword } from "../../../../engine/src/index.ts";

import {
  bloom,
  sprite,
  retreat,
  setup,
  settle,
  play,
} from "../testing/unleashed-activation-costs.ts";

describe("Bashful Bloom", () => {
  it.each([0, 1, 3, 4, 5])(
    "discounts for %i friendly Temporary units and floors Energy at zero",
    (count) => {
      const game = setup({
        legend: bloom,
        board: Array.from({ length: count }, () => ({ cardId: sprite })),
      });
      const legend = game.id("p1", bloom),
        cost = Math.max(0, 4 - count),
        action = { type: "activate" as const, card: legend, ability: 0 };
      if (cost) {
        game.energy("p1", cost - 1);
        game.playerOne.expectFailure(action);
        game.energy("p1", 1);
      }
      game.act("p1", action);
      expect(game.state.cards[legend].ready).toBe(false);
      settle(game);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.ids("p1", sprite, "board")).toHaveLength(count + 1);
      const token = game.state.cards[game.ids("p1", sprite, "board").at(-1)!];
      expect(token).toMatchObject({ ready: true, location: "p1:base" });
      expect(might(game.state, token)).toBe(3);
      expect(keyword(game.state, token, "temporary")).toBe(1);
      game.playerOne.expectFailure(action);
    },
  );
  it("counts non-token Temporary units and excludes enemies and ordinary tokens", () => {
    const game = setup(
      { legend: bloom, board: [{ cardId: "unl-081-219" }, { cardId: "ogn-271-298" }] },
      { board: [{ cardId: sprite }] },
    );
    game.energy("p1", 2);
    const action = { type: "activate" as const, card: game.id("p1", bloom), ability: 0 };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.ids("p1", sprite, "board")).toHaveLength(1);
  });
  it("still counts Temporary when LeBlanc prevents its trigger", () => {
    const game = setup({
      legend: bloom,
      board: [
        { cardId: "unl-090-219", location: "battlefield:0" },
        { cardId: sprite, location: "battlefield:0" },
      ],
    });
    expect(keyword(game.state, game.state.cards[game.id("p1", sprite, "board")], "temporary")).toBe(
      1,
    );
    game.energy("p1", 2);
    const action = { type: "activate" as const, card: game.id("p1", bloom), ability: 0 };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("locks its discount before responses remove the Temporary units", () => {
    const game = setup({ legend: bloom, hand: [retreat], board: [{ cardId: sprite }] });
    game.energy("p1", 3);
    game.playerOne.activate(game.id("p1", bloom), 0);
    play(game, retreat, [[game.id("p1", sprite, "board")]]);
    expect(game.ids("p1", sprite, "board")).toHaveLength(1);
    expect(game.state.cards[game.id("p1", bloom)].ready).toBe(false);
  });
  it("kills the created Sprite at its controller's next Beginning before another activation", () => {
    const game = setup({ legend: bloom });
    game.energy("p1", 4);
    game.playerOne.activate(game.id("p1", bloom), 0);
    settle(game);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    expect(game.ids("p1", sprite, "board")).toHaveLength(0);
    expect(game.state.cards[game.id("p1", bloom)].ready).toBe(true);
    game.energy("p1", 3);
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", bloom), ability: 0 });
  });
  it("offers the free activation and preserves its result through JSON continuation", () => {
    const game = setup({
      legend: bloom,
      board: Array.from({ length: 4 }, () => ({ cardId: sprite })),
    });
    const action = { type: "activate" as const, card: game.id("p1", bloom), ability: 0 };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(result.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    settle(game);
  });
});
