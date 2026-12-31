import { describe, expect, it } from "vitest";

import {
  archer,
  unit,
  big,
  retreat,
  setup,
  cast,
  choose,
  strength,
} from "../testing/unleashed-stun-return.ts";

describe("Icevale Archer", () => {
  for (const own of [false, true])
    it(`may pay one Energy to reduce a ${own ? "friendly" : "enemy"} unit here`, () => {
      const game = setup(
        { board: [{ cardId: archer }] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      game.energy("p1", 1);
      const source = game.id("p1", archer, "board"),
        target = own ? source : game.id("p2", unit, "board");
      game.playerOne.move([source], "battlefield:0");
      choose(game, [[target]]);
      expect(strength(game, target)).toBe(own ? 1 : 3);
      expect(game.state.players.p1.energy).toBe(0);
    });
  it("may decline and cannot choose a unit elsewhere", () => {
    const game = setup(
      { board: [{ cardId: archer }] },
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: big }] },
    );
    game.energy("p1", 1);
    game.playerOne.move([game.id("p1", archer, "board")], "battlefield:0");
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", big, "board")]],
    });
    choose(game, [], false);
    expect(game.state.players.p1.energy).toBe(1);
  });
  it("loses the here restriction when its source leaves in response", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: archer }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.energy("p1", 1);
    const source = game.id("p1", archer, "board"),
      target = game.id("p2", unit, "board");
    game.playerOne.move([source], "battlefield:0");
    game.playerOne.chooseTargets([[target]]);
    cast(game, retreat, [[source]]);
    expect(strength(game, target)).toBe(4);
  });
});
