import { expectAccelerate } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, play } from "../testing/origins-effects.ts";

describe("Lee Sin, Centered", () => {
  it("may pay Accelerate to enter ready", () => expectAccelerate("ogn-151-298", 6, "ogn-126-298"));
  it("losing Lee Sin's buffed-unit aura causes lethal damage to be checked again", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [
            ...resources(),
            { cardId: "ogn-151-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0", buff: 1, damage: 5 },
          ],
        },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-151-298"),
      ally = game.id("p1", "ogn-219-298", "board");
    expect(might(game.state, game.state.cards[ally])).toBe(7);
    play(game, "ogn-229-298", [[lee]]);
    game.resolveChain();
    expect(game.state.cards[lee].zone).toBe("trash");
    expect(game.state.cards[ally].zone).toBe("trash");
  });
});
