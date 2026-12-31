import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, settle } from "../testing/triggers.ts";
describe("Protector's Shield", () => {
  it("Quick-Draws onto a defender and requires it to be assigned damage first", () => {
    const card = "rad-123-167",
      unit = "ogn-219-298",
      allyId = "ogn-044-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [
            ...resources(),
            { cardId: "unl-t05" },
            { cardId: unit, location: "battlefield:0" },
            { cardId: allyId, location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: enemy }] },
      },
      fields,
    );
    const target = game.id("p1", unit, "board"),
      ally = game.id("p1", allyId),
      before = might(game.state, game.state.cards[target]);
    game.playerOne.endTurn();
    game.playerTwo.move([game.id("p2", enemy)], "battlefield:0");
    game.pass();
    game.energy("p1", 2);
    const gold = game.id("p1", "unl-t05", "board");
    game.playerOne.activate(gold, 0, { costs: [[gold]] });
    game.playerOne.play(game.id("p1", card));
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(before + 1);
    for (let i = 0; i < 10 && !game.state.prompt; i++) game.pass();
    game.playerTwo.expectFailure({ type: "assignDamage", order: [ally, target] });
    game.playerTwo.assignDamage([target, ally]);
  });
});
