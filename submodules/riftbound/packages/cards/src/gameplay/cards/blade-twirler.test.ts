import { describe, expect, it } from "vitest";

import {
  unit,
  setup,
  cast,
  end,
  twirler,
  wallop,
  choose,
  move,
} from "../testing/player-targets.ts";

describe("triggers on only the first move", () => {
  it("triggers on only the first move of a turn, then resets next turn", () => {
    const game = setup(
      { hand: [wallop], board: [{ cardId: twirler }, { cardId: unit, location: "battlefield:0" }] },
      { deck: [unit, unit, unit, unit] },
    );
    const card = game.id("p1", twirler, "board");
    move(game, card);
    choose(game, "p2");
    cast(game, wallop, [[card]]);
    move(game, card, "p1:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p2.trash).toHaveLength(1);
    end(game);
    end(game);
    move(game, card);
    choose(game, "p2");
    expect(game.state.players.p2.trash).toHaveLength(2);
  });
});
