import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Prepared Neophyte", () => {
  it("gains four Might after spending at least four Energy on a spell", () => {
    const card = "unl-004-219",
      spell = "ogs-022-024",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: [...resources(), { cardId: card }] },
        p2: { board: [{ cardId: enemy }] },
      },
      fields,
    );
    const source = game.id("p1", card),
      before = might(game.state, game.state.cards[source]);
    play(game, spell, [[game.id("p2", enemy)]]);
    settle(game);
    expect(might(game.state, game.state.cards[source])).toBe(before + 4);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[source])).toBe(before);
  });
});
