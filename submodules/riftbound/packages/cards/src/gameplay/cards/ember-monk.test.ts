import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, play, settle } from "../testing/triggers.ts";

describe("Ember Monk", () => {
  it("Ember Monk sees spells played from Hidden but ignores ordinary plays", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-057-298", "ogn-095-298"],
          board: [
            ...resources(),
            { cardId: "ogn-167-298" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const monk = game.id("p1", "ogn-167-298"),
      guard = game.id("p1", "ogn-219-298", "board"),
      hidden = game.id("p1", "ogn-057-298");
    const initial = might(game.state, game.state.cards[monk]);
    game.power("p1", runeIds.chaos);
    game.playerOne.hide(hidden, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    game.playerOne.play(hidden, { targets: [[guard]] });
    settle(game);
    expect(might(game.state, game.state.cards[monk])).toBe(initial + 2);
    play(game, "ogn-095-298", [[guard]]);
    settle(game);
    expect(might(game.state, game.state.cards[monk])).toBe(initial + 2);
  });
});
