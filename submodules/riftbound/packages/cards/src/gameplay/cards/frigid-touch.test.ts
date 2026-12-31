import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, effectiveMight, might } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Frigid Touch", () => {
  it("Frigid Touch applies both reductions without a minimum Might or killing an undamaged unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-066-221"], board: resources() },
        p2: { board: [{ cardId: "ogn-044-298" }] },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-044-298");
    fund(game, "sfd-066-221", true);
    game.playerOne.play(game.id("p1", "sfd-066-221"), { targets: [[unit], [unit]], repeat: [0] });
    settle(game);
    expect(effectiveMight(game.state, game.state.cards[unit])).toBe(-2);
    expect(might(game.state, game.state.cards[unit])).toBe(0);
    expect(game.state.cards[unit].zone).toBe("board");
  });
});
