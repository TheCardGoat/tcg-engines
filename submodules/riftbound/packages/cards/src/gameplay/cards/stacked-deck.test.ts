import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, projectGame } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/deck-inspection.ts";

describe("Stacked Deck", () => {
  it("Stacked Deck privately inspects three cards and recycles only the unselected ones", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-183-298"],
          board: resources(),
          deck: ["ogn-219-298", "ogn-049-298", "ogn-096-298", "ogn-013-298"],
        },
      },
      fields,
    );
    const original = game.state.players.p1.deck;
    play(game, "ogn-183-298");
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "inspectDeck",
      player: "p1",
      cards: original.slice(0, 3),
    });
    expect(game.state.players.p1.deck).toEqual(original);
    expect(projectGame(game.state, "p1").choiceCards?.map((c) => c.id)).toEqual(
      original.slice(0, 3),
    );
    for (const viewer of ["p2", undefined] as const) {
      const view = projectGame(game.state, viewer);
      expect(view.choiceCards).toBeUndefined();
      for (const id of original) expect(JSON.stringify(view)).not.toContain(`"${id}"`);
    }
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseCards", cards: [] });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [original[3]] });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [original[1]] });
    expect(game.state).toEqual(before);
    game.playerOne.chooseCards([original[1]]);
    expect(game.state.players.p1.hand).toEqual([original[1]]);
    expect(game.state.players.p1.deck[0]).toBe(original[3]);
    expect(new Set(game.state.players.p1.deck.slice(1))).toEqual(
      new Set([original[0], original[2]]),
    );
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(0);
    expect(game.state.players.p1.played).toBe(1);
  });
});
