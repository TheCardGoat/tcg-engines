import { describe, expect, it } from "vitest";

import {
  smith,
  unit,
  gear,
  setup,
  settle,
  fund,
  events,
  move,
} from "../testing/spiritforged-inspection.ts";

describe("Apprentice Smith", () => {
  it("reveals and draws a gear when moving, but waits for responses", () => {
    const game = setup({ deck: [gear, unit], board: [{ cardId: smith }] });
    const [top, next] = game.state.players.p1.deck;
    move(game, game.id("p1", smith, "board"));
    expect(game.state.players.p1.hand).toEqual([]);
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(game.state.players.p1.hand).toEqual([top]);
    expect(game.state.players.p1.deck).toEqual([next]);
    expect(events(game, "draw")).toHaveLength(1);
    expect(events(game, "revealed")).toEqual([
      expect.objectContaining({ card: top, cardId: gear }),
    ]);
  });
  it("recycles a non-gear instead of drawing the next card", () => {
    const game = setup({ deck: [unit, gear], board: [{ cardId: smith }] });
    const [top, next] = game.state.players.p1.deck;
    move(game, game.id("p1", smith, "board"));
    settle(game);
    expect(game.state.players.p1.deck).toEqual([next, top]);
    expect(events(game, "draw")).toEqual([]);
    expect(game.state.players.p1.hand).toEqual([]);
  });
  it("inspects an empty deck without burnout", () => {
    const game = setup({ deck: [], board: [{ cardId: smith }] });
    move(game, game.id("p1", smith, "board"));
    settle(game);
    expect(events(game, "burnout")).toEqual([]);
    expect(events(game, "draw")).toEqual([]);
  });
  it("also triggers when a spell moves it to base", () => {
    const game = setup({
      hand: ["ogn-173-298"],
      deck: [gear],
      board: [{ cardId: smith, location: "battlefield:0" }],
    });
    const id = game.id("p1", smith, "board"),
      top = game.state.players.p1.deck[0];
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[id]],
      destinations: ["p1:base"],
    });
    settle(game);
    expect(game.state.cards[id].location).toBe("p1:base");
    expect(game.state.players.p1.hand).toEqual([top]);
  });
  it("honors Shaco's replacement without recycling or drawing a replacement card", () => {
    const game = setup({ deck: ["ogn-194-298", gear], board: [{ cardId: smith }] });
    const [top, next] = game.state.players.p1.deck;
    move(game, game.id("p1", smith, "board"));
    settle(game);
    game.playerOne.inspectReplacement(top, "banish");
    settle(game);
    expect(game.state.cards[top].zone).toBe("banished");
    expect(game.state.players.p1.deck).toEqual([next]);
    expect(events(game, "recycled")).toEqual([]);
    expect(events(game, "draw")).toEqual([]);
  });
});
