import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/deck-inspection.ts";

describe("Blind Fury", () => {
  it("Blind Fury plays the opponent's top card under the caster's control while preserving ownership", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-025-298", "ogn-229-298"], board: resources() },
        p2: { deck: ["ogn-219-298", "ogn-049-298"] },
      },
      fields,
    );
    const unit = game.state.players.p2.deck[0];
    play(game, "ogn-025-298");
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    expect(game.state.cards[unit]).toMatchObject({ owner: "p2", controller: "p1", zone: "chain" });
    game.playerOne.play(unit);
    expect(game.state.cards[unit].location).toBe("p1:base");
    play(game, "ogn-229-298", [[unit]]);
    settle(game);
    expect(game.state.players.p2.trash).toContain(unit);
    expect(game.state.players.p1.trash).not.toContain(unit);
  });
});
