import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, fund } from "../testing/choices.ts";

describe("Party Favors", () => {
  it.each([0, 1])(
    "Party Favors lets the opponent choose Cards or Runes (%i) for both players",
    (option) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-071-298"], board: resources(), runeDeck: [runeIds.calm] },
          p2: { runeDeck: [runeIds.body] },
        },
        fields,
      );
      const firstRune = game.id("p1", runeIds.calm, "runeDeck"),
        secondRune = game.id("p2", runeIds.body, "runeDeck");
      fund(game, "ogn-071-298");
      game.playerOne.play(game.id("p1", "ogn-071-298"));
      game.resolveChain();
      expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
      game.playerTwo.chooseOption(option);
      for (const player of ["p1", "p2"] as const)
        expect(game.state.players[player].hand).toHaveLength(option === 0 ? 1 : 0);
      for (const rune of [firstRune, secondRune]) {
        expect(game.state.cards[rune].zone).toBe(option === 1 ? "board" : "runeDeck");
        if (option === 1) expect(game.state.cards[rune].ready).toBe(false);
      }
    },
  );
});
