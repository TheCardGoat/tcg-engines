import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Siphon Power, Viktor", () => {
  it("strengthens friendly units and weakens enemies at the chosen battlefield", () => {
    const card = "ogn-266-298",
      unit = "ogn-219-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [card], board: [...resources(), { cardId: unit, location: "battlefield:0" }] },
        p2: { board: [{ cardId: enemy }] },
      },
      fields,
    );
    const ally = game.id("p1", unit, "board"),
      foe = game.id("p2", enemy),
      allyBefore = might(game.state, game.state.cards[ally]),
      enemyBefore = might(game.state, game.state.cards[foe]);
    game.playerOne.endTurn();
    game.playerTwo.move([foe], "battlefield:0");
    game.pass();
    play(game, card, [["battlefield:0"]]);
    settle(game);
    expect(might(game.state, game.state.cards[ally])).toBe(allyBefore + 1);
    expect(might(game.state, game.state.cards[foe])).toBe(enemyBefore - 1);
  });
});
