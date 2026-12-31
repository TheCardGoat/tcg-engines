import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Confront", () => {
  it("draws and makes units played this turn enter ready", () => {
    const card = "ogn-129-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card, unit], board: resources() } },
      fields,
    );
    const top = game.state.players.p1.deck[0];
    play(game, card);
    settle(game);
    expect(game.state.players.p1.hand).toContain(top);
    play(game, unit);
    settle(game);
    expect(game.state.cards[game.id("p1", unit, "board")].ready).toBe(true);
  });
});
