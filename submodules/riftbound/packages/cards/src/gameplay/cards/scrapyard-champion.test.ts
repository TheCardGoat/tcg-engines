import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Scrapyard Champion", () => {
  it.each([false, true])("discards two then draws two only with Legion: %s", (prior) => {
    const card = "ogn-020-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card, unit, unit, ...(prior ? ["ogn-040-298"] : [])], board: resources() } },
      fields,
    );
    if (prior) {
      play(game, "ogn-040-298");
      settle(game);
    }
    const discarded = game.ids("p1", unit, "hand"),
      top = game.state.players.p1.deck.slice(0, 2);
    play(game, card);
    settle(game);
    if (prior) {
      game.playerOne.chooseCards(discarded);
      settle(game);
    }
    expect(game.state.players.p1.hand).toEqual(prior ? top : discarded);
    for (const id of discarded) expect(game.state.cards[id].zone).toBe(prior ? "trash" : "hand");
  });
});
