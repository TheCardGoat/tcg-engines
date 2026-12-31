import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/turn-history.ts";

describe("Poro Herder", () => {
  it.each([false, true])(
    "Poro Herder checks friendly Poro presence when it is played (present=%s)",
    (present) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-061-298"],
            board: [...resources(), ...(present ? [{ cardId: "ogn-052-298" }] : [])],
          },
          p2: { board: [{ cardId: "ogn-052-298" }] },
        },
        fields,
      );
      play(game, "ogn-061-298");
      settle(game);
      expect(game.state.cards[game.id("p1", "ogn-061-298")].buff).toBe(present ? 1 : 0);
      expect(game.state.players.p1.hand).toHaveLength(present ? 1 : 0);
    },
  );
  it("Poro Herder's already-triggered effect survives removal of the Poro", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-061-298", "ogn-104-298"],
          board: [...resources(), { cardId: "ogn-052-298" }],
        },
      },
      fields,
    );
    play(game, "ogn-061-298");
    play(game, "ogn-104-298", [[game.id("p1", "ogn-052-298", "board")]]);
    settle(game);
    expect(game.state.cards[game.id("p1", "ogn-061-298")].buff).toBe(1);
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
});
