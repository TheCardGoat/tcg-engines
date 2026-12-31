import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/movement.ts";

describe("chooses Charm's", () => {
  it("chooses Charm's destination up front and preserves the moved enemy's controller and readiness", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-043-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-049-298", ready: false }] },
      },
      fields,
    );
    const card = game.id("p1", "ogn-043-298"),
      enemy = game.id("p2", "ogn-049-298");
    fund(game, "ogn-043-298");
    const action = { type: "play" as const, card, targets: [[enemy]] };
    game.playerOne.expectFailure(action);
    game.playerOne.expectFailure({ ...action, destinations: ["p1:base"] });
    game.act("p1", { ...action, destinations: ["battlefield:0"] });
    expect(game.state.cards[enemy].location).toBe("p2:base");
    expect(game.state.showdown).toBeUndefined();
    game.resolveChain();
    expect(game.state.cards[enemy]).toMatchObject({
      location: "battlefield:0",
      controller: "p2",
      ready: false,
    });
    expect(game.state.showdown).toMatchObject({ attacker: "p2", defender: "p1", combat: true });
    expect(game.state.priority).toBe("p2");
  });
});
