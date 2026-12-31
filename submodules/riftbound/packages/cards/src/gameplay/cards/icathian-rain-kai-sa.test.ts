import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, fund } from "../testing/origins-effects.ts";

describe("Icathian Rain", () => {
  it("Icathian Rain chooses six times and pays Deflect for every occurrence", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-248-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-013-298" }] },
      },
      fields,
    );
    const target = game.id("p2", "ogn-013-298", "board"),
      card = game.id("p1", "ogn-248-298", "hand");
    fund(game, "ogn-248-298");
    const action = {
      type: "play" as const,
      card,
      targets: Array.from({ length: 6 }, () => [target]),
    };
    game.playerOne.expectFailure(action);
    game.power("p1", runeIds.body, 6);
    game.act("p1", action);
    game.resolveChain();
    expect(
      game.state.events
        .filter((event) => event.type === "damage" && event.card === target)
        .map((event) => event.amount),
    ).toEqual([2, 2, 2, 2, 2, 2]);
    expect(game.state.cards[target].zone).toBe("trash");
  });
});
