import { describe, expect, it } from "vitest";

import { might, projectGame, suggestedActions } from "../../../../engine/src/index.ts";

import { settle, bargain } from "../testing/repeat-interactions.ts";

describe("offers its target", () => {
  it("offers its target's controller the payment, and declining counters the spell", () => {
    const { game, original, unit } = bargain();
    expect(game.state.prompt).toMatchObject({
      type: "effectPayment",
      player: "p1",
      cost: { energy: 2, power: 0 },
    });
    expect(projectGame(game.state, "p1").prompt).toMatchObject({
      type: "effectPayment",
      cost: { energy: 2 },
    });
    expect(game.attempt("p2", { type: "payEffect", pay: false })).toMatchObject({
      ok: false,
      state: game.state,
    });
    expect(suggestedActions(game.state, "p1")).toContainEqual({ type: "payEffect", pay: false });
    game.playerOne.payEffect(false);
    settle(game);
    expect(game.state.cards[original].zone).toBe("trash");
    expect(might(game.state, game.state.cards[unit])).toBe(4);
    expect(game.state.players.p1.played).toBe(0);
  });
});
