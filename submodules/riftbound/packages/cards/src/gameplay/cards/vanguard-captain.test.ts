import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Vanguard Captain", () => {
  it.each([false, true])("creates two Recruits only when Legion is active: %s", (prior) => {
    const card = "ogn-218-298",
      recruit = "ogn-271-298";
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
    const tokens = game.ids("p1", recruit, "board");
    expect(tokens).toHaveLength(prior ? 2 : 0);
    expect(tokens.every((id) => game.state.cards[id].location === "p1:base")).toBe(true);
  });
});
