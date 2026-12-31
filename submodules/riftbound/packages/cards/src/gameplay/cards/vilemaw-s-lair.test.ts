import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { resources, fund } from "../testing/movement.ts";

describe("allows Ride the Wind", () => {
  it("allows Ride the Wind to choose base from Vilemaw's Lair, negates the move, and still readies", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298", ready: false, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-295-298", "ogn-280-298"],
    );
    fund(game, "ogn-173-298");
    const card = game.id("p1", "ogn-173-298"),
      unit = game.id("p1", "ogn-219-298", "board");
    const version = game.state.cards[unit].version;
    const action = {
      type: "play" as const,
      card,
      targets: [[unit]],
      destinations: ["p1:base" as const],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[unit].ready).toBe(false);
    game.resolveChain();
    expect(game.state.cards[card].zone).toBe("trash");
    expect(game.state.cards[unit]).toMatchObject({
      location: "battlefield:0",
      ready: true,
      version,
    });
    expect(game.state.cards[unit].movesThisTurn ?? 0).toBe(0);
    expect(game.state.events.filter((e) => e.type === "moved" || e.type === "recalled")).toEqual(
      [],
    );
  });
});
