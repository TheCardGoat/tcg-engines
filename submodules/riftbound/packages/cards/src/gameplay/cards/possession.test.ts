import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, projectGame, might } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/control-changes.ts";

describe("Possession", () => {
  it.each([true, false])(
    "Possession preserves the board incarnation and statuses, including readiness %s",
    (ready) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-203-298", "ogn-050-298", "ogn-207-298"], board: resources() },
          p2: {
            board: [
              { cardId: "ogn-049-298", location: "battlefield:0", ready, buff: 1, damage: 1 },
            ],
          },
        },
        fields,
      );
      const unit = game.id("p2", "ogn-049-298");
      const version = game.state.cards[unit].version;
      play(game, "ogn-050-298", [[unit]]);
      settle(game);
      play(game, "ogn-207-298", [[unit]]);
      settle(game);
      play(game, "ogn-203-298", [[unit]]);
      settle(game);
      expect(game.state.cards[unit]).toMatchObject({
        owner: "p2",
        controller: "p1",
        location: "p1:base",
        zone: "board",
        version,
        ready,
        buff: 1,
        damage: 1,
        stunned: true,
      });
      expect(might(game.state, game.state.cards[unit])).toBe(9);
      expect(game.state.cards[unit].movesThisTurn ?? 0).toBe(0);
      expect(game.state.events.filter((e) => e.type === "moved")).toEqual([]);
      expect(game.state.battlefields[0].controller).toBeUndefined();
      expect(game.state.players.p1.points).toBe(0);
      for (const viewer of ["p1", "p2", undefined] as const)
        expect(projectGame(game.state, viewer).cards.find((c) => c.id === unit)).toMatchObject({
          owner: "p2",
          controller: "p1",
          location: "p1:base",
        });
    },
  );
  it.each([false, true])(
    "Possession recalls through Vilemaw's Lair while Flash movement is negated (response: %s)",
    (respond) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-203-298"], board: resources() },
          p2: {
            hand: respond ? ["ogs-011-024"] : [],
            board: [...resources(), { cardId: "ogn-185-298", location: "battlefield:0" }],
          },
        },
        ["ogn-295-298", "ogn-297-298"],
      );
      const target = game.id("p2", "ogn-185-298");
      play(game, "ogn-203-298", [[target]]);
      if (respond) {
        game.pass();
        play(game, "ogs-011-024", [[target]], "p2");
        game.pass();
        game.pass();
        expect(game.state.cards[target]).toMatchObject({
          controller: "p2",
          location: "battlefield:0",
        });
      }
      settle(game);
      const controller = "p1";
      expect(game.state.cards[target]).toMatchObject({
        controller,
        location: `${controller}:base`,
      });
      expect(game.state.players.p1.hand).toHaveLength(0);
      expect(game.state.players.p2.hand).toHaveLength(0);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.events.filter((e) => e.type === "moved")).toEqual([]);
      expect(game.state.events.filter((e) => e.type === "recalled")).toHaveLength(1);
      expect(game.state.events.filter((e) => e.type === "controlChanged")).toHaveLength(1);
    },
  );
});
