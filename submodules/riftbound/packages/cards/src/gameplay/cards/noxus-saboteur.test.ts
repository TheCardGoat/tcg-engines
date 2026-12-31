import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, play } from "../testing/permissions.ts";

describe("Noxus Saboteur", () => {
  it("Noxus Saboteur forbids revealing Hidden cards only while it remains at their battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-135-298", "ogn-169-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-018-298" }] },
      },
      fields,
    );
    const hidden = game.id("p1", "ogn-135-298"),
      saboteur = game.id("p2", "ogn-018-298");
    game.power("p1", runeIds.body);
    game.playerOne.hide(hidden, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.move([saboteur], "battlefield:0");
    game.pass();
    game.playerOne.expectFailure({ type: "play", card: hidden });
    play(game, "ogn-169-298", [[saboteur]]);
    game.resolveChain();
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(hidden);
    expect(game.state.cards[hidden].zone).toBe("board");
  });
});
