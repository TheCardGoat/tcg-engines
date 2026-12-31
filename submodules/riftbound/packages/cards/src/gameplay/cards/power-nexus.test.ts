import { describe, expect, it } from "vitest";

import {
  card,
  unit,
  runes,
  setup,
  settle,
  accept,
  conquer,
} from "../testing/spiritforged-utility.ts";

describe("Power Nexus", () => {
  it("Power Nexus requires four unrestricted Power after holding to score its extra point", () => {
    const game = setup({ board: [{ cardId: unit, location: "battlefield:0" }] }, {}, card(214));
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.state.players.p1.points).toBe(1);
    game.power("p1", runes.mind, 3);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    game.power("p1", runes.fury);
    accept(game);
    expect(game.state.players.p1.points).toBe(2);
  });
  it("Power Nexus can be declined and does not trigger on conquer", () => {
    const game = setup({ board: [{ cardId: unit }] }, {}, card(214));
    conquer(game);
    expect(game.state.prompt).toBeUndefined();
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.players.p1.points).toBe(2);
  });
});
