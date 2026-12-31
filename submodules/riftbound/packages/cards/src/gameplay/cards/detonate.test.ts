import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import {
  detonate,
  blade,
  fields,
  resources,
  settle,
  fund,
  cast,
  setup,
} from "../testing/spiritforged-spells.ts";

describe("Detonate", () => {
  it.each(["p1", "p2"] as const)(
    "Detonate makes the destroyed gear's controller %s draw two",
    (player) => {
      const game = setup([detonate]),
        gear = game.id(player, blade),
        ownDeck = game.state.players.p1.deck.length,
        otherDeck = game.state.players.p2.deck.length;
      cast(game, detonate, [[gear]]);
      expect(game.state.cards[gear].zone).toBe("trash");
      expect(game.state.players.p1.deck).toHaveLength(ownDeck - (player === "p1" ? 2 : 0));
      expect(game.state.players.p2.deck).toHaveLength(otherDeck - (player === "p2" ? 2 : 0));
    },
  );
  it("Detonate snapshots controller rather than owner before a stolen gear goes to trash", () => {
    const game = new RiftboundTestEngine(
        { p1: { hand: [detonate], board: [...resources(), { cardId: blade, owner: "p2" }] } },
        fields,
      ),
      gear = game.id("p1", blade),
      deck = game.state.players.p1.deck.length;
    cast(game, detonate, [[gear]]);
    expect(game.state.players.p2.trash).toContain(gear);
    expect(game.state.players.p1.deck).toHaveLength(deck - 2);
  });
  it("Detonate does not draw when a Gold target sacrifices itself in response", () => {
    const game = setup([detonate]),
      gold = game.id("p2", "sfd-t03"),
      deck = game.state.players.p2.deck.length;
    fund(game, detonate);
    game.playerOne.play(game.id("p1", detonate), { targets: [[gold]] });
    game.pass();
    game.playerTwo.activate(gold, 0, { costs: [[gold]] });
    settle(game);
    expect(game.state.cards[gold].zone).toBe("removed");
    expect(game.state.players.p2.deck).toHaveLength(deck);
  });
});
