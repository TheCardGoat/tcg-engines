import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/turn-history.ts";

describe("Dune Drake", () => {
  it.each([false, true])(
    "Dune Drake checks ready enemies when its attack effect resolves (ready=%s)",
    (ready) => {
      const game = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: "ogn-131-298" }] },
          p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0", ready }] },
        },
        fields,
      );
      const drake = game.id("p1", "ogn-131-298");
      game.playerOne.move([drake], "battlefield:0");
      game.resolveChain();
      expect(might(game.state, game.state.cards[drake])).toBe(
        getGameplayCard("ogn-131-298").might! + (ready ? 2 : 0),
      );
    },
  );
  it("Dune Drake loses its prospective bonus if the only ready enemy is exhausted before resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-131-298" }] },
        p2: {
          board: [{ cardId: "ogn-219-298", location: "battlefield:0" }, ...resources()],
          hand: ["ogn-048-298"],
        },
      },
      fields,
    );
    const drake = game.id("p1", "ogn-131-298"),
      defender = game.id("p2", "ogn-219-298", "board");
    game.playerOne.move([drake], "battlefield:0");
    game.pass();
    fund(game, "ogn-048-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-048-298"), { costs: [[defender]] });
    game.resolveChain();
    expect(game.state.cards[defender].ready).toBe(false);
    expect(might(game.state, game.state.cards[drake])).toBe(getGameplayCard("ogn-131-298").might!);
  });
});
