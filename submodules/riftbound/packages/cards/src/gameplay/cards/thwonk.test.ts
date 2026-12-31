import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat-interactions.ts";

describe("rejects units outside", () => {
  it("rejects units outside combat and defenders, but can stun the caster's own attackers", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-040-221"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const [a, b, outside] = game.ids("p1", "ogn-219-298", "board"),
      defender = game.id("p2", "ogn-088-298");
    fund(game, "sfd-040-221", "p1", true);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-040-221"),
      repeat: [0],
      targets: [[a], [b]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.move([a, b], "battlefield:0");
    settle(game);
    for (const target of [outside, defender])
      expect(game.attempt("p1", { ...action, targets: [[a], [target]] })).toMatchObject({
        ok: false,
        state: game.state,
      });
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[a].stunned).toBe(true);
    expect(game.state.cards[b].stunned).toBe(true);
    expect(game.state.cards[defender].stunned).toBe(false);
  });
});
