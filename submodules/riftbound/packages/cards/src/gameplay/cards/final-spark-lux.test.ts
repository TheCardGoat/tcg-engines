import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Final Spark, Lux", () => {
  it("deals eight damage to the chosen unit", () => {
    const spell = "ogs-022-024",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [spell], board: resources() }, p2: { board: [{ cardId: unit }] } },
      fields,
    );
    const target = game.id("p2", unit);
    play(game, spell, [[target]]);
    settle(game);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "damage", card: target, amount: 8 }),
    );
    expect(game.state.cards[target].zone).toBe("trash");
  });
});
