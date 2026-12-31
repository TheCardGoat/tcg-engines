import { describe, expect, it } from "vitest";

import { settle, rage, secondId, basic, cast, choose } from "../testing/dragons-rage.ts";

describe("moves with one initial", () => {
  it("moves with one initial target, then finalizes a separate targeted ability after the spell resolves", () => {
    const game = basic(),
      first = cast(game),
      second = game.id("p2", secondId);
    expect(game.state.chain[0].targets.map((group) => group.map((ref) => ref.id))).toEqual([
      [first],
    ]);
    const version = game.state.cards[first].version;
    expect(game.state.cards[first].location).toBe("p2:base");
    settle(game);
    expect(game.state.cards[first]).toMatchObject({
      location: "battlefield:0",
      ready: false,
      version,
      movesThisTurn: 1,
    });
    expect(game.state.cards[game.id("p1", rage, "trash")].zone).toBe("trash");
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      candidates: [[second]],
    });
    expect(game.state.cards[first].damage).toBe(0);
    expect(game.state.cards[second].damage).toBe(0);
    choose(game);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0]).toMatchObject({
      source: { cardId: rage, location: "battlefield:0" },
      subject: { id: first, version },
    });
    expect(game.state.chain[0].spell).toBeUndefined();
    settle(game);
    expect(game.state.cards[first].zone).toBe("trash");
    expect(game.state.cards[second]).toMatchObject({ zone: "board", damage: 4 });
    expect(game.state.events.filter((e) => e.type === "damage")).toEqual([
      expect.objectContaining({ card: first, amount: 5, source: second }),
      expect.objectContaining({ card: second, amount: 4, source: first }),
    ]);
  });
});
