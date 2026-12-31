import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund, play } from "../testing/origins-effects.ts";

describe("Morbid Return", () => {
  it("Morbid Return retrieves a friendly unit; Rebuke cannot return a unit from base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-170-298", "ogn-172-298"], board: resources(), trash: ["ogn-219-298"] },
        p2: {
          board: [{ cardId: "ogn-049-298" }, { cardId: "ogn-088-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const recovered = game.id("p1", "ogn-219-298", "trash");
    play(game, "ogn-170-298", [[recovered]]);
    game.resolveChain();
    expect(game.state.cards[recovered].zone).toBe("hand");
    fund(game, "ogn-172-298");
    const card = game.id("p1", "ogn-172-298", "hand");
    game.playerOne.expectFailure({ type: "play", card, targets: [[game.id("p2", "ogn-049-298")]] });
    const unit = game.id("p2", "ogn-088-298");
    game.playerOne.play(card, { targets: [[unit]] });
    game.resolveChain();
    expect(game.state.cards[unit].zone).toBe("hand");
  });
});
