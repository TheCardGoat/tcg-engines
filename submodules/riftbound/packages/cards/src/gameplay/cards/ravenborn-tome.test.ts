import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play } from "../testing/permissions.ts";

describe("Ravenborn Tome", () => {
  it("Ravenborn Tome binds its bonus to the next finalized spell, not a later reaction resolving first", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-029-298", "ogn-133-298"],
          board: [...resources(), { cardId: "ogn-032-298" }],
        },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const [first, second] = game.ids("p2", "ogn-088-298");
    game.playerOne.activate(game.id("p1", "ogn-032-298"), 0);
    game.resolveChain();
    play(game, "ogn-029-298", [[first], [second]]);
    play(game, "ogn-133-298");
    game.pass();
    game.pass();
    expect(game.state.cards[first].damage).toBe(1);
    game.resolveChain();
    expect(game.state.cards[first].damage).toBe(5);
    expect(game.state.cards[second].damage).toBe(5);
  });
});
