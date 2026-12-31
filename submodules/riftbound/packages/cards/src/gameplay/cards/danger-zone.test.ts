import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Danger Zone", () => {
  it("Danger Zone accepts any domain for Repeat independently of its base Power", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-182-221"],
          board: [...resources(), { cardId: "token:mech" }, { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: "token:mech" }] },
      },
      fields,
    );
    fund(game, "sfd-182-221", true);
    game.playerOne.play(game.id("p1", "sfd-182-221"), { repeat: [0], power: ["fury", "body"] });
    settle(game);
    expect(might(game.state, game.state.cards[game.id("p1", "token:mech")])).toBe(5);
    expect(might(game.state, game.state.cards[game.id("p2", "token:mech")])).toBe(3);
    expect(might(game.state, game.state.cards[game.id("p1", "ogn-219-298", "board")])).toBe(4);
  });
});
