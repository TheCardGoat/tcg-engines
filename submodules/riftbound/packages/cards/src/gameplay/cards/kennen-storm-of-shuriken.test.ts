import { describe, expect, it } from "vitest";
import { keyword } from "../../../../engine/src/index.ts";

import {
  kennen,
  brittle,
  wallop,
  unit,
  chaos,
  setup,
  settle,
  grant,
} from "../testing/kennen-flow.ts";

describe("Burns the top two", () => {
  it("Burns the top two cards on play", () => {
    const game = setup({ hand: [kennen], deck: [brittle, wallop, unit] });
    game.energy("p1", 3);
    game.power("p1", chaos);
    game.playerOne.play(game.id("p1", kennen, "hand"));
    settle(game);
    expect(game.state.players.p1.trash.map((id) => game.state.cards[id].cardId)).toEqual([
      brittle,
      wallop,
    ]);
    expect(game.state.players.p1.deck).toHaveLength(1);
  });
  it("grants a previously unplayable spell Flow equal to its printed cost", () => {
    const game = setup({ trash: [wallop] }),
      target = game.id("p1", wallop, "trash");
    grant(game, target);
    expect(keyword(game.state, game.state.cards[target], "flow")).toBe(1);
    game.energy("p1", 2);
    game.playerOne.play(target, { targets: [[game.id("p1", unit, "board")]] });
    settle(game);
    expect(game.state.cards[target].zone).toBe("banished");
    expect(game.state.cards[target].grantedFlow ?? []).toHaveLength(0);
  });
});
