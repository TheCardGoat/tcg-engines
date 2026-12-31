import { describe, expect, it } from "vitest";

import { keyword, might } from "../../../../engine/src/index.ts";

import { perfect, unit, setup, cast } from "../testing/flow.ts";

describe("Perfect Execution", () => {
  it("Perfect Execution readies and grants Assault 3", () => {
    const game = setup(
        { trash: [perfect], board: [{ cardId: unit, ready: false }] },
        { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      ),
      target = game.id("p1", unit, "board");
    const card = cast(game, perfect, "trash", [[target]]);
    expect(game.state.cards[card].zone).toBe("banished");
    expect(game.state.cards[target].ready).toBe(true);
    expect(keyword(game.state, game.state.cards[target], "assault")).toBe(3);
    game.playerOne.move([target], "battlefield:0");
    expect(might(game.state, game.state.cards[target])).toBe(11);
  });
});
