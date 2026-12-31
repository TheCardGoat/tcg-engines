import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Trifarian Gloryseeker", () => {
  it.each([false, true])("buffs itself only after another card was played: %s", (prior) => {
    const card = "ogn-217-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card, ...(prior ? ["ogn-040-298"] : [])], board: resources() } },
      fields,
    );
    if (prior) {
      play(game, "ogn-040-298");
      settle(game);
    }
    play(game, card);
    settle(game);
    expect(game.state.cards[game.id("p1", card, "board")].buff).toBe(prior ? 1 : 0);
  });
});
