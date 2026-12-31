import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources } from "../testing/permissions.ts";

describe("Eager Apprentice", () => {
  it("Eager Apprentice can discount before Sky Splitter so its floor does not stop a free Energy cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-014-298"],
          board: [
            ...resources(),
            { cardId: "ogn-084-298", location: "battlefield:0" },
            { cardId: "ogn-059-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:1" }] },
      },
      fields,
    );
    game.power("p1", runeIds.fury);
    game.playerOne.play(game.id("p1", "ogn-014-298"), {
      targets: [[game.id("p2", "ogn-088-298")]],
    });
    game.resolveChain();
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[game.id("p2", "ogn-088-298")].damage).toBe(5);
  });
});
