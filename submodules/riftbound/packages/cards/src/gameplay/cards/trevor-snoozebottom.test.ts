import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Trevor Snoozebottom", () => {
  it("gains Shield while defending", () => expectCombatMightKeyword("unl-048-219", "shield", 1));
  it("plays a ready Temporary Sprite at his battlefield when holding", () => {
    const card = "unl-048-219",
      sprite = "unl-t07";
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: card, location: "battlefield:0" }] } },
      fields,
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    const token = game.id("p1", sprite, "board");
    expect(game.state.cards[token]).toMatchObject({ location: "battlefield:0", ready: true });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.cards[token].zone).toBe("removed");
  });
});
