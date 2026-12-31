import { describe, expect, it } from "vitest";

import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { dignitary, body, order, kill, setup, destroy } from "../testing/unleashed-foundations.ts";

describe("Black Rose Dignitary", () => {
  it("gains Assault while attacking", () => {
    expectCombatMightKeyword(dignitary, "assault", 1);
  });
  it("Black Rose Dignitary channels one exhausted rune on death", () => {
    const game = setup({ hand: [kill], runeDeck: [body, order], board: [{ cardId: dignitary }] });
    const id = game.id("p1", body, "runeDeck"),
      remaining = game.id("p1", order, "runeDeck");
    destroy(game, game.id("p1", dignitary));
    expect(game.state.cards[id]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.cards[remaining].zone).toBe("runeDeck");
  });
});
