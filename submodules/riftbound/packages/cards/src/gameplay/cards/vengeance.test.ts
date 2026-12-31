import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Vengeance", () => {
  it("kills a chosen unit", () => {
    const card = "ogn-229-298",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card], board: resources() }, p2: { board: [{ cardId: unit }] } },
      fields,
    );
    const target = game.id("p2", unit);
    play(game, card, [[target]]);
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
  });
});
