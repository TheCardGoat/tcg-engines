import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Yuumi, Magical Cat", () => {
  it("gives another defender Might and Tank when defending", () => {
    const card = "unl-056-219",
      unit = "ogn-219-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: enemy }] },
        p2: {
          board: [
            { cardId: card, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const yuumi = game.id("p2", card),
      ally = game.id("p2", unit),
      before = might(game.state, game.state.cards[ally]);
    game.playerOne.move([game.id("p1", enemy)], "battlefield:0");
    game.playerTwo.chooseTargets([[ally]]);
    settle(game);
    expect(might(game.state, game.state.cards[ally])).toBe(before + 3);
    for (let i = 0; i < 10 && !game.state.prompt; i++) game.pass();
    game.playerOne.expectFailure({ type: "assignDamage", order: [yuumi, ally] });
    game.playerOne.assignDamage([ally, yuumi]);
  });
});
