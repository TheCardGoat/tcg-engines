import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/resolution-selection.ts";

describe("Cull the Weak", () => {
  it("Cull the Weak has no upfront targets and resolves each sacrifice before asking the next player", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-209-298"], board: [...resources(), { cardId: "ogn-096-298" }] },
        p2: { board: [{ cardId: "ogn-013-298" }, { cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const own = game.id("p1", "ogn-096-298", "board"),
      enemy = game.id("p2", "ogn-013-298", "board");
    play(game, "ogn-209-298");
    expect(game.state.chain[0].targets).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p1", options: [own] });
    game.playerOne.chooseCards([own]);
    expect(game.state.cards[own].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(0);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
    game.playerTwo.chooseCards([enemy]);
    expect(game.state.cards[enemy].zone).toBe("trash");
    expect(game.state.players.p2.power).toEqual({});
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
});
