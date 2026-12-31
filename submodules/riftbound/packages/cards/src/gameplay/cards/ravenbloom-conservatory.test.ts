import { describe, expect, it } from "vitest";

import {
  unit,
  big,
  spell,
  gear,
  setup,
  settle,
  events,
} from "../testing/spiritforged-battlefields.ts";

describe("reveals and takes", () => {
  it("reveals and takes a spell without drawing, even with multiple defenders", () => {
    const game = setup(
      215,
      { board: [{ cardId: big }] },
      {
        deck: [spell, gear],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const top = game.state.players.p2.deck[0];
    game.playerOne.move([game.id("p1", big)], "battlefield:0");
    settle(game);
    expect(game.state.players.p2.hand).toEqual([top]);
    expect(events(game, "revealed").map((e) => e.card)).toContain(top);
    expect(events(game, "lookedAtDeck")).toEqual([]);
    expect(events(game, "revealedDeck")).toHaveLength(1);
    expect(events(game, "draw")).toEqual([]);
  });
  it("recycles a non-spell without revealing its new position", () => {
    const game = setup(
      215,
      { board: [{ cardId: big }] },
      { deck: [gear, spell, unit], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const top = game.state.players.p2.deck[0];
    game.playerOne.move([game.id("p1", big)], "battlefield:0");
    settle(game);
    expect(game.state.players.p2.hand).toEqual([]);
    expect(game.state.players.p2.deck).toContain(top);
    expect(events(game, "recycled")).toHaveLength(1);
    expect(events(game, "recycled")[0].card).toBeUndefined();
    expect(events(game, "revealed").map((e) => e.card)).toEqual([top]);
  });
});
