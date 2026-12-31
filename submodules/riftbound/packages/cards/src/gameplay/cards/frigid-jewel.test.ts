import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  jewel,
  unit,
  premonition,
  setup,
  cast,
  end,
  choose,
} from "../testing/hide-draw-triggers.ts";

describe("queues exactly one second-draw", () => {
  it("queues exactly one second-draw trigger during draw three, after the spell finishes", () => {
    const game = setup({ hand: [premonition], board: [{ cardId: jewel }, { cardId: unit }] });
    const target = game.id("p1", unit, "board");
    cast(game, premonition);
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(3);
    expect(game.state.prompt?.type).toBe("targets");
    choose(game, [[target]]);
    expect(might(game.state, game.state.cards[target])).toBe(6);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    end(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(0);
    expect(game.state.players.p2.cardsDrawnThisTurn).toBe(1);
  });
});
