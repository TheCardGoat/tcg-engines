import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/conditional-units.ts";

describe("Leona", () => {
  const strength = (game: RiftboundTestEngine, id: string) =>
    might(game.state, game.state.cards[id]);
  it.each([
    { score: 4, field: "ogn-280-298", ready: false },
    { score: 5, field: "ogn-280-298", ready: true },
    { score: 5, field: "ogn-276-298", ready: false },
    { score: 6, field: "ogn-276-298", ready: true },
  ])(
    "Leona compares $score against the current Victory Score ($field)",
    ({ score, field, ready }) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-079-298"], board: resources() }, p2: { points: score } },
        [field, "ogn-297-298"],
      );
      play(game, "ogn-079-298");
      expect(game.state.cards[game.id("p1", "ogn-079-298")].ready).toBe(ready);
    },
  );
  it("Leona continuously reduces only stunned enemies here and updates when she leaves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: "ogn-079-298", location: "battlefield:0" }],
        },
        p2: {
          hand: ["ogn-050-298", "ogn-207-298"],
          board: [...resources(), { cardId: "ogn-088-298" }, { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    const leona = game.id("p1", "ogn-079-298"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.endTurn();
    game.playerTwo.move([enemy], "battlefield:0");
    expect(strength(game, enemy)).toBe(8);
    play(game, "ogn-050-298", [[enemy]], "p2");
    settle(game);
    expect(strength(game, enemy)).toBe(1);
    if (game.state.priority !== "p2") game.pass();
    play(game, "ogn-207-298", [[enemy]], "p2");
    settle(game);
    expect(strength(game, enemy)).toBe(3);
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-104-298", [[leona]]);
    settle(game);
    expect(strength(game, enemy)).toBe(11);
    expect(strength(game, game.id("p2", "ogn-049-298"))).toBe(5);
  });
});
