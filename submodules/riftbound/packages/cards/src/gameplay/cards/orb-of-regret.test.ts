import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

describe("Orb of Regret", () => {
  it.each([
    ["ogn-219-298", 3],
    ["ogn-271-298", 1],
  ] as const)("exhausts to reduce %s to %i Might for the turn", (unit, expected) => {
    const game = new RiftboundTestEngine({
      p1: { board: [{ cardId: "ogn-090-298" }] },
      p2: { board: [{ cardId: unit }] },
    });
    const orb = game.id("p1", "ogn-090-298"),
      target = game.id("p2", unit);
    const original = might(game.state, game.state.cards[target]);
    game.playerOne.activate(orb, 0, { targets: [[target]] });
    game.resolveChain();
    expect(game.state.cards[orb].ready).toBe(false);
    expect(might(game.state, game.state.cards[target])).toBe(expected);
    game.playerOne.expectFailure({ type: "activate", card: orb, ability: 0, targets: [[target]] });
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[target])).toBe(original);
  });
});
