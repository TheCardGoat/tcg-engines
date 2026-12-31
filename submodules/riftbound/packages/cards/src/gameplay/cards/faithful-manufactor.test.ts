import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Faithful Manufactor", () => {
  it("plays a Recruit at its location when played", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-211-298"], board: resources() } },
      fields,
    );
    play(game, "ogn-211-298");
    settle(game);
    const recruits = game.ids("p1", "ogn-271-298", "board");
    expect(recruits).toHaveLength(1);
    expect(game.state.cards[recruits[0]].location).toBe("p1:base");
  });
});
