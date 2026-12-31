import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Drag Under", () => {
  it("costs two less Energy from banishment and kills a battlefield unit", () => {
    const card = "sfd-164-221",
      anvil = "rad-012-167",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [anvil], deck: [card], board: resources() },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      fields,
    );
    const spell = game.id("p1", card, "deck"),
      target = game.id("p2", unit);
    play(game, anvil);
    settle(game);
    expect(game.state.cards[spell].zone).toBe("banished");
    game.energy("p1", 3);
    game.power("p1", "ogn-214-298");
    game.playerOne.play(spell, { targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.players.p1.energy).toBe(0);
  });
});
