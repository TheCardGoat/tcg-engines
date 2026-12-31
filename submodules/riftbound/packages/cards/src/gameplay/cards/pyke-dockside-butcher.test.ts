import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { expectGankingMovement } from "../testing/ganking.ts";
import { fields, resources, settle } from "../testing/triggers.ts";
describe("Pyke, Dockside Butcher", () => {
  it("can move between battlefields with Ganking", () => expectGankingMovement("unl-028-219"));
  it.each([false, true])("can pay extra Power when played from Hidden: %s", (paid) => {
    const card = "unl-028-219",
      unit = "ogn-219-298",
      rune = "ogn-007-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [card], board: [...resources(), { cardId: unit, location: "battlefield:0" }] },
      },
      fields,
    );
    const pyke = game.id("p1", card, "hand"),
      before = might(game.state, game.state.cards[pyke]);
    game.power("p1", rune);
    game.playerOne.hide(pyke, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    if (paid) game.power("p1", rune);
    game.playerOne.play(pyke, { payAdditional: paid });
    settle(game);
    expect(game.state.cards[pyke]).toMatchObject({ zone: "board", ready: paid });
    expect(might(game.state, game.state.cards[pyke])).toBe(before + (paid ? 2 : 0));
  });
});
