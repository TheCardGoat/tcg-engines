import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Against the Odds", () => {
  it("grants two Might per enemy at the friendly unit's battlefield", () => {
    const card = "sfd-001-221",
      unit = "ogn-219-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [card], board: [...resources(), { cardId: unit, location: "battlefield:0" }] },
        p2: { board: [{ cardId: enemy }, { cardId: enemy }] },
      },
      fields,
    );
    const defender = game.id("p1", unit, "board"),
      attackers = game.ids("p2", enemy, "board"),
      before = might(game.state, game.state.cards[defender]);
    game.playerOne.endTurn();
    game.playerTwo.move(attackers, "battlefield:0");
    game.pass();
    play(game, card, [[defender]]);
    settle(game);
    expect(might(game.state, game.state.cards[defender])).toBe(before + 4);
  });
});
