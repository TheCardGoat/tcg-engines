import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword, might, tags } from "../../../../engine/src/index.ts";

import {
  fields,
  soldier,
  resources,
  settle,
  fund,
  play,
  expectTokens,
} from "../testing/rule-tokens.ts";

describe("Royal Guard", () => {
  it.each(["p1:base", "battlefield:0"] as const)(
    "Royal Guard plays a Sand Soldier at %s",
    (location) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["sfd-157-221"],
            board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
          },
        },
        fields,
      );
      fund(game, "sfd-157-221");
      game.playerOne.play(game.id("p1", "sfd-157-221"), { location });
      settle(game);
      const [token] = expectTokens(game, soldier, 1, "p1", location);
      expect(might(game.state, game.state.cards[token])).toBe(2);
      expect(tags(game.state, game.state.cards[token])).toEqual(["Shurima"]);
      expect(keyword(game.state, game.state.cards[token], "temporary")).toBe(0);
    },
  );
  it("Royal Guard's live here follows a move in response to its play trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-157-221", "ogs-011-024"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    fund(game, "sfd-157-221");
    const guard = game.id("p1", "sfd-157-221");
    game.playerOne.play(guard, { location: "battlefield:0" });
    expect(game.state.cards[guard].zone).toBe("board");
    expect(game.ids("p1", soldier)).toHaveLength(0);
    play(game, "ogs-011-024", [[guard]]);
    expectTokens(game, soldier, 1);
  });
  it("Royal Guard cannot play a token here after it leaves the board", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-157-221", "ogn-104-298"], board: resources() } },
      fields,
    );
    fund(game, "sfd-157-221");
    const guard = game.id("p1", "sfd-157-221");
    game.playerOne.play(guard);
    play(game, "ogn-104-298", [[guard]]);
    expect(game.state.cards[guard].zone).toBe("hand");
    expect(game.ids("p1", soldier)).toHaveLength(0);
  });
});
