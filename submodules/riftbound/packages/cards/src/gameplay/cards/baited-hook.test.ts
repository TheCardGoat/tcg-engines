import { hook } from "../testing/inspection-effects.ts";
import { describe, expect, it } from "vitest";

import { settle } from "../testing/inspection-effects.ts";

describe("Baited Hook", () => {
  it("Baited Hook limits its free unit to the actual killed Might plus one", () => {
    const { game, victim, original } = hook();
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", options: [original[0]] });
    for (const card of original.slice(1))
      game.playerOne.expectFailure({ type: "chooseCards", cards: [card] });
    game.playerOne.chooseCards([original[0]]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(new Set(game.state.players.p1.deck)).toEqual(new Set(original.slice(1)));
    game.playerOne.play(original[0]);
    expect(game.state.cards[original[0]]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.players.p1.energy).toBe(0);
  });
});
