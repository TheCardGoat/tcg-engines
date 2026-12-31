import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources } from "../testing/permissions.ts";

describe("Herald of Scales", () => {
  it("Herald of Scales stacks its Dragon discount without reducing the cost below one", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-031-298"],
          board: [
            ...resources(),
            { cardId: "ogn-140-298" },
            { cardId: "ogn-140-298" },
            { cardId: "ogn-140-298" },
          ],
        },
      },
      fields,
    );
    game.power("p1", runeIds.fury);
    const action = { type: "play" as const, card: game.id("p1", "ogn-031-298") };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    game.resolveChain();
    expect(game.state.players.p1.nextSpellDiscount).toBe(5);
  });
});
