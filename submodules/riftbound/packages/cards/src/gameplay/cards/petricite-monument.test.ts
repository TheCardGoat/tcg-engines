import { describe, expect, it } from "vitest";

import {
  monument,
  unit,
  refuge,
  runes,
  setup,
  settle,
  fund,
  deflect,
} from "../testing/spiritforged-passives.ts";

describe("Petricite Monument", () => {
  it("stacks with printed Deflect and other copies for friendly units only", () => {
    const game = setup(
      {
        board: [
          { cardId: monument },
          { cardId: monument },
          { cardId: unit },
          { cardId: "ogn-041-298", location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    expect(deflect(game, game.id("p1", unit))).toBe(2);
    expect(deflect(game, game.id("p1", "ogn-041-298"))).toBe(4);
    expect(deflect(game, game.id("p2", unit))).toBe(0);
    expect(deflect(game, game.id("p1", monument))).toBe(0);
  });
  it.each([false, true])(
    "conditional Deflect checks other grants regardless of board order (%s)",
    (reverse) => {
      const auras = [{ cardId: refuge }, { cardId: monument }];
      if (reverse) auras.reverse();
      const game = setup({
        board: [...auras, { cardId: unit, buff: 1 }, { cardId: "ogn-232-298", buff: 1 }],
      });
      expect(deflect(game, game.id("p1", unit, "board"))).toBe(1);
      expect(deflect(game, game.id("p1", "ogn-232-298"))).toBe(2);
    },
  );
  it("Spirit's Refuge does not add a second instance to Mighty Fiora", () => {
    const game = setup({ board: [{ cardId: refuge }, { cardId: "ogn-232-298", buff: 1 }] });
    expect(deflect(game, game.id("p1", "ogn-232-298"))).toBe(1);
  });
  it("charges the enemy for choosing its protected unit", () => {
    const game = setup(
      { hand: ["ogn-058-298"], board: [{ cardId: unit }] },
      { board: [{ cardId: monument }, { cardId: unit }] },
    );
    const target = game.id("p2", unit);
    fund(game, "ogn-058-298");
    const action = {
      type: "play" as const,
      card: game.id("p1", "ogn-058-298"),
      targets: [[target]],
    };
    game.playerOne.expectFailure(action);
    game.power("p1", runes.order);
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
  it("expires on its controller's next beginning before hold scoring", () => {
    const game = setup({
      board: [{ cardId: monument }, { cardId: unit, location: "battlefield:0" }],
    });
    const id = game.id("p1", monument),
      target = game.id("p1", unit);
    game.playerOne.endTurn();
    settle(game);
    expect(game.state.cards[id].zone).toBe("board");
    game.playerTwo.endTurn();
    expect(game.state.players.p1.points).toBe(0);
    expect(deflect(game, target)).toBe(1);
    settle(game);
    expect(game.state.cards[id].zone).toBe("trash");
    expect(deflect(game, target)).toBe(0);
    expect(game.state.players.p1.points).toBe(1);
    const events = game.state.events;
    expect(events.findIndex((e) => e.type === "killed" && e.card === id)).toBeLessThan(
      events.findIndex((e) => e.type === "hold"),
    );
  });
  it("retains Spirit's Refuge's fallback grant after Temporary expires", () => {
    const game = setup({
      board: [{ cardId: refuge }, { cardId: monument }, { cardId: unit, buff: 1 }],
    });
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    expect(deflect(game, game.id("p1", unit, "board"))).toBe(1);
  });
});
