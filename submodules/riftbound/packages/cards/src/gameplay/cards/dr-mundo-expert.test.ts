import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields } from "../testing/battlefields.ts";

describe("Mundo", () => {
  it("Mundo recycles three cards as one event for Karma and immediately loses that Might", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          trash: ["ogn-219-298", "ogn-049-298", "ogn-052-298", "ogn-088-298"],
          board: [{ cardId: "ogn-109-298" }, { cardId: "ogn-235-298" }],
        },
      },
      fields,
    );
    const mundo = game.id("p1", "ogn-109-298");
    expect(might(game.state, game.state.cards[mundo])).toBe(10);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    const selected = game.state.players.p1.trash.slice(0, 3);
    expect(game.state.prompt).toMatchObject({ reason: "recycle", min: 3, max: 3 });
    game.playerOne.expectFailure({ type: "chooseCards", cards: selected.slice(0, 2) });
    game.playerOne.chooseCards(selected);
    expect(might(game.state, game.state.cards[mundo])).toBe(7);
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    expect(game.state.triggers).toHaveLength(1);
    game.playerOne.chooseTargets([[mundo]]);
    game.resolveChain();
    expect(game.state.cards[mundo].buff).toBe(1);
    expect(might(game.state, game.state.cards[mundo])).toBe(8);
    expect(game.state.players.p1.deck.slice(-3).sort()).toEqual([...selected].sort());
  });
  it("Mundo recycles as many as possible when fewer than three cards remain", () => {
    const game = new RiftboundTestEngine(
      { p1: { trash: ["ogn-219-298"], board: [{ cardId: "ogn-109-298" }] } },
      fields,
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ min: 1, max: 1 });
    game.playerOne.chooseCards(game.state.players.p1.trash);
    expect(game.state.players.p1.trash).toEqual([]);
  });
});
