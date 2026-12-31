import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Pit Crew", () => {
  it("readies when its controller plays gear", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-040-298"],
          board: [...resources(), { cardId: "ogn-091-298", ready: false }],
        },
      },
      fields,
    );
    const crew = game.id("p1", "ogn-091-298");
    play(game, "ogn-040-298");
    settle(game);
    expect(game.state.cards[crew].ready).toBe(true);
  });
});
