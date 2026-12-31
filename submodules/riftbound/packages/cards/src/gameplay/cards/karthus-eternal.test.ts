import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/departure-triggers.ts";

describe("Karthus", () => {
  it.each([0, 1, 2])("Karthus adds one separate Deathknell per friendly copy (%s)", (copies) => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [
            ...resources(),
            { cardId: "ogn-096-298" },
            ...Array.from({ length: copies }, () => ({ cardId: "ogn-236-298" })),
          ],
        },
        p2: { board: [{ cardId: "ogn-236-298" }] },
      },
      fields,
    );
    play(game, "ogn-229-298", [[game.id("p1", "ogn-096-298")]]);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(1 + copies);
    expect(game.state.players.p2.hand).toHaveLength(0);
  });
  it("Karthus applies to a simultaneous Deathknell even when Karthus also dies", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogs-002-024"], board: resources() },
        p2: {
          board: [
            { cardId: "ogn-236-298", location: "battlefield:0" },
            { cardId: "ogn-096-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    play(game, "ogs-002-024", [["battlefield:0"]]);
    settle(game);
    expect(game.state.cards[game.id("p2", "ogn-236-298")].zone).toBe("trash");
    expect(game.state.cards[game.id("p2", "ogn-096-298")].zone).toBe("trash");
    expect(game.state.players.p2.hand).toHaveLength(2);
  });
});
