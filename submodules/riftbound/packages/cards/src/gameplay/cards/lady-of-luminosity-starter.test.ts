import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Lady of Luminosity, Starter", () => {
  it("draws when an expensive spell is played and resolves", () => {
    const legend = "ogs-021-024",
      spell = "ogs-022-024",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      { p1: { legend, hand: [spell], board: resources() }, p2: { board: [{ cardId: enemy }] } },
      fields,
    );
    const top = game.state.players.p1.deck[0];
    play(game, spell, [[game.id("p2", enemy)]]);
    settle(game);
    expect(game.state.players.p1.hand).toContain(top);
  });
});
