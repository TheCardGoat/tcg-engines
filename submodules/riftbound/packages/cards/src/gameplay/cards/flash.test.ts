import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, fund, play, settle } from "../testing/movement-origins.ts";

const bar = "ogn-277-298";

describe("Flash", () => {
  it("moves up to two friendly units to their base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogs-011-024"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:1" },
          ],
        },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const first = game.id("p1", "ogn-219-298"),
      second = game.id("p1", "ogn-049-298"),
      card = game.id("p1", "ogs-011-024");
    fund(game, "ogs-011-024");
    game.playerOne.expectFailure({
      type: "play",
      card,
      targets: [[first, game.id("p2", "ogn-219-298")]],
    });
    game.playerOne.play(card, { targets: [[first, second]] });
    settle(game);
    for (const unit of [first, second]) expect(game.state.cards[unit].location).toBe("p1:base");
  });
  it("Flash creates departure triggers but a corrective recall does not", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogs-011-024", "ogs-020-024", "ogn-229-298"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
          ],
        },
      },
      [bar, fields[1]],
    );
    const flashed = game.id("p1", "ogn-219-298"),
      recalled = game.id("p1", "ogn-049-298");
    play(game, "ogs-011-024", [[flashed]]);
    settle(game);
    expect(might(game.state, game.state.cards[flashed])).toBe(5);
    play(game, "ogs-020-024", [[recalled]]);
    settle(game);
    play(game, "ogn-229-298", [[recalled]]);
    settle(game);
    expect(game.state.cards[recalled].location).toBe("p1:base");
    expect(might(game.state, game.state.cards[recalled])).toBe(5);
    expect(game.state.events.filter((e) => e.type === "moved").map((e) => e.card)).toEqual([
      flashed,
    ]);
  });
});
