import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("stunning an enemy", () => {
  it("stunning an enemy triggers Eclipse Herald and Radiant Dawn, but stunning it again does not", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-050-298", "ogn-050-298"],
          legend: "ogn-261-298",
          board: [...resources(), { cardId: "ogn-059-298", ready: false }],
        },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const herald = game.id("p1", "ogn-059-298"),
      enemy = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-050-298", [[enemy]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.chooseTargets([[herald]]);
    settle(game);
    expect(game.state.cards[herald]).toMatchObject({ ready: true, buff: 1 });
    expect(might(game.state, game.state.cards[herald])).toBe(9);
    play(game, "ogn-050-298", [[enemy]]);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(might(game.state, game.state.cards[herald])).toBe(9);
  });
});
