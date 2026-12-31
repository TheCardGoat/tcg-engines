import { conquer } from "../testing/conquer-activation.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/conquer-activation.ts";

describe("Rocket", () => {
  const rocketId = "ogn-252-298";
  it("Rocket deals five to a base unit and then recovers only after a real conquer", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [rocketId, "ogn-219-298"], board: [...resources(), { cardId: "ogn-049-298" }] },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const rocket = game.id("p1", rocketId, "hand"),
      enemy = game.id("p2", "ogn-088-298");
    play(game, rocketId, [[enemy]]);
    settle(game);
    expect(game.state.cards[enemy].damage).toBe(5);
    expect(game.state.cards[rocket].zone).toBe("trash");
    const discard = game.id("p1", "ogn-219-298", "hand");
    conquer(game, game.id("p1", "ogn-049-298"));
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: rocket } },
    });
    const action = { type: "chooseTargets" as const, targets: [], costs: [[discard]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.state.cards[discard].zone).toBe("trash");
    expect(game.state.cards[rocket].zone).toBe("trash");
    settle(game);
    expect(game.state.cards[rocket].zone).toBe("hand");
  });
  it("Rocket's trash trigger can be declined and rejects unpaid or illegal discards atomically", () => {
    const game = new RiftboundTestEngine(
      { p1: { trash: [rocketId], hand: ["ogn-219-298"], board: [{ cardId: "ogn-049-298" }] } },
      fields,
    );
    const rocket = game.id("p1", rocketId, "trash");
    conquer(game, game.id("p1", "ogn-049-298"));
    const before = game.state;
    for (const costs of [[], [[rocket]], [[game.id("p1", "ogn-049-298")]]]) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [], costs });
      expect(game.state).toEqual(before);
    }
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.cards[rocket].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
});
