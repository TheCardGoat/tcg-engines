import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { fields, resources } from "../testing/movement.ts";

describe("Unforgiven", () => {
  it("Unforgiven restricts moves to or from base, and suggestions include the chosen destination", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-259-298",
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    game.energy("p1", 2);
    const card = game.id("p1", "ogn-259-298"),
      unit = game.id("p1", "ogn-219-298", "board");
    const action = { type: "activate" as const, card, ability: 0, targets: [[unit]] };
    game.playerOne.expectFailure({ ...action, destinations: ["battlefield:1"] });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ ...action, destinations: ["p1:base"] }),
    );
    game.act("p1", { ...action, destinations: ["p1:base"] });
    game.resolveChain();
    expect(game.state.cards[unit].location).toBe("p1:base");
  });
});
