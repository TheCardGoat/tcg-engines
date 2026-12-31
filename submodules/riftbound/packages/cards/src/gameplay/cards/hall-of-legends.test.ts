import { describe, expect, it } from "vitest";

import {
  card,
  unit,
  legend,
  setup,
  settle,
  accept,
  conquer,
} from "../testing/spiritforged-utility.ts";

describe("Hall of Legends", () => {
  it("Hall of Legends selects its controller's legend during resolution without targeting", () => {
    const game = setup({ legend, board: [{ cardId: unit }] }, { legend }, card(210));
    const id = game.id("p1", legend, "legend");
    game.playerOne.activate(id, 0);
    game.energy("p1", 1);
    conquer(game);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]], payCost: true });
    accept(game);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", options: [id] });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [game.id("p2", legend, "legend")] });
    game.playerOne.chooseCards([id]);
    settle(game);
    expect(game.state.cards[id].ready).toBe(true);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Hall of Legends can be declined and only triggers on conquer", () => {
    const game = setup({ legend, board: [{ cardId: unit }] }, {}, card(210));
    conquer(game);
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
});
