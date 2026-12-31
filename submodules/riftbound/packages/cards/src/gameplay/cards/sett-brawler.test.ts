import { resources, play, settle } from "../testing/triggers.ts";
import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields } from "../testing/costs.ts";

describe("Sett", () => {
  it("buffs himself when played and again after conquering", () => {
    const card = "ogn-164-298";
    const game = new RiftboundTestEngine({ p1: { hand: [card], board: resources() } }, fields);
    play(game, card);
    settle(game);
    const sett = game.id("p1", card);
    expect(game.state.cards[sett].buff).toBe(1);
    game.playerOne.activate(sett, 0, { costs: [[sett]] });
    settle(game);
    expect(game.state.cards[sett].buff).toBe(0);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    game.playerOne.move([sett], "battlefield:0");
    game.pass();
    game.pass();
    settle(game);
    expect(game.state.cards[sett].buff).toBe(1);
  });
  it("Sett must spend his own buff and cannot repeat without another buff", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-164-298", buff: 1 },
            { cardId: "ogn-219-298", buff: 1 },
          ],
        },
      },
      fields,
    );
    const card = game.id("p1", "ogn-164-298"),
      other = game.id("p1", "ogn-219-298", "board");
    const initial = might(game.state, game.state.cards[card]);
    game.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[other]] });
    game.playerOne.activate(card, 0, { costs: [[card]] });
    game.resolveChain();
    expect(might(game.state, game.state.cards[card])).toBe(initial + 3);
    game.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[card]] });
  });
});
