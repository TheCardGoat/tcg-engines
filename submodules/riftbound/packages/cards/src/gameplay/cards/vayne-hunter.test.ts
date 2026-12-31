import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/conditional-units.ts";

describe("Vayne", () => {
  it.each([false, true])(
    "Vayne enters ready only when the opponent controls a battlefield (%s)",
    (occupied) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-035-298"], board: resources() },
          p2: { board: occupied ? [{ cardId: "ogn-219-298", location: "battlefield:0" }] : [] },
        },
        fields,
      );
      play(game, "ogn-035-298");
      expect(game.state.cards[game.id("p1", "ogn-035-298")].ready).toBe(occupied);
    },
  );
  it.each([false, true])("Vayne's conquer return can be declined or paid (%s)", (paid) => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...resources(), { cardId: "ogn-035-298" }] } },
      fields,
    );
    const vayne = game.id("p1", "ogn-035-298");
    game.playerOne.move([vayne], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    if (paid) game.energy("p1", 1);
    game.playerOne.chooseTargets([], { payCost: paid });
    settle(game);
    expect(game.state.cards[vayne].zone).toBe(paid ? "hand" : "board");
    expect(game.state.players.p1.energy).toBe(0);
  });
});
