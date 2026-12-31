import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Magma Wurm", () => {
  it("makes other friendly units enter ready", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [unit], board: [...resources(), { cardId: "ogn-011-298" }] } },
      fields,
    );
    const target = game.id("p1", unit, "hand");
    play(game, unit);
    settle(game);
    expect(game.state.cards[target]).toMatchObject({ zone: "board", ready: true });
  });
});
