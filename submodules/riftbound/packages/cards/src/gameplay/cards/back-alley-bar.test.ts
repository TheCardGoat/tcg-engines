import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/movement-origins.ts";

const bar = "ogn-277-298";

describe("Back-Alley Bar", () => {
  it.each(["p1", "p2"] as const)(
    "Back-Alley Bar belongs to its controller's trigger group when %s leaves",
    (player) => {
      const game = new RiftboundTestEngine(
        { [player]: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] } },
        [bar, fields[1]],
      );
      if (player === "p2") {
        game.playerOne.endTurn();
        settle(game);
      }
      const unit = game.id(player, "ogn-219-298", "board");
      const before = might(game.state, game.state.cards[unit]);
      game.asPlayer(player).move([unit], `${player}:base`);
      expect(game.state.chain).toEqual([
        expect.objectContaining({
          controller: player,
          source: { id: "battlefield:0", cardId: bar, location: "battlefield:0", version: 0 },
          subject: { id: unit, version: game.state.cards[unit].version },
        }),
      ]);
      expect(game.state.events.filter((e) => e.type === "moved")).toEqual([
        expect.objectContaining({
          card: unit,
          origin: "battlefield:0",
          location: `${player}:base`,
        }),
      ]);
      settle(game);
      expect(might(game.state, game.state.cards[unit])).toBe(before + 1);
      game.asPlayer(player).endTurn();
      settle(game);
      expect(might(game.state, game.state.cards[unit])).toBe(before);
    },
  );
  it("Back-Alley Bar gives each departing unit its own increase without affecting other origins", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:1" },
          ],
        },
      },
      [bar, fields[1]],
    );
    const units = game.ids("p1", "ogn-219-298", "board");
    game.playerOne.move(units, "p1:base");
    expect(game.state.prompt).toMatchObject({ type: "orderTriggers" });
    expect(game.state.triggers).toHaveLength(2);
    settle(game);
    expect(units.map((id) => might(game.state, game.state.cards[id]))).toEqual([5, 5, 4]);
  });
  it("Back-Alley Bar loses its reference when the departing unit returns to hand in response", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      [bar, fields[1]],
    );
    const unit = game.id("p1", "ogn-219-298");
    game.playerOne.move([unit], "p1:base");
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-104-298", [[unit]]);
    settle(game);
    expect(game.state.cards[unit].zone).toBe("hand");
    expect(game.state.cards[unit].modifiers).toEqual([]);
  });
});
