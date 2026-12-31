import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/resolution-selection.ts";

describe("King's Edict", () => {
  it("King's Edict delegates the non-targeted choice to the opponent and excludes caster-controlled units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-237-298"], board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-013-298" }, { cardId: "ogn-049-298" }] },
      },
      fields,
    );
    const own = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-013-298");
    play(game, "ogn-237-298");
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [own] });
    game.playerTwo.chooseCards([enemy]);
    expect(game.state.cards[enemy].zone).toBe("trash");
    expect(game.state.cards[own].zone).toBe("board");
  });
});
