import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { rune, runes } from "../testing/battlefields.ts";

describe("Find Your Center", () => {
  it.each([5, 6])(
    "Find Your Center compares the opponent's score with Aspirant's increased victory score (%s)",
    (points) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-047-298"], board: runes(3), runeDeck: [rune] }, p2: { points } },
        ["ogn-276-298", "ogn-297-298"],
      );
      game.energy("p1", 1);
      const action = { type: "play" as const, card: game.id("p1", "ogn-047-298") };
      expect(game.attempt("p1", action).ok).toBe(points === 6);
      if (points === 5) game.energy("p1", 2);
      game.act("p1", action);
      game.resolveChain();
      expect(game.state.players.p1.hand).toHaveLength(1);
      expect(game.state.players.p1.runeDeck).toHaveLength(0);
    },
  );
});
