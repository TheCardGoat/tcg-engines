import { describe, expect, it } from "vitest";

import { jae, heart, stun, setup, settle, cast, drawCount } from "../testing/targeting-events.ts";

describe("Jae", () => {
  it("Jae draws from each own spell choice before resolution and keeps the draw if countered", () => {
    const game = setup({ hand: [stun], board: [{ cardId: jae }] }, { hand: ["ogn-064-298"] });
    const target = game.id("p1", jae);
    cast(game, stun, [[target]]);
    expect(game.state.chain.map((i) => i.source.cardId)).toEqual([stun, jae]);
    const spell = game.id("p1", stun, "chain");
    cast(game, "ogn-064-298", [[spell]], "p2");
    settle(game);
    expect(drawCount(game)).toBe(1);
    expect(game.state.cards[target].stunned).toBe(false);
  });
  it("Jae ignores friendly abilities and enemy spells", () => {
    const game = setup({ board: [{ cardId: jae }, { cardId: heart }] }, { hand: ["ogn-095-298"] });
    const target = game.id("p1", jae);
    game.playerOne.activate(game.id("p1", heart), 0, { targets: [[target]] });
    settle(game);
    expect(drawCount(game)).toBe(0);
    game.playerOne.endTurn();
    settle(game);
    cast(game, "ogn-095-298", [[target]], "p2");
    settle(game);
    expect(drawCount(game)).toBe(0);
  });
  it("Jae's trigger is retained if he leaves after being chosen", () => {
    const game = setup({ hand: [stun, "ogn-104-298"], board: [{ cardId: jae }] });
    const target = game.id("p1", jae);
    cast(game, stun, [[target]]);
    cast(game, "ogn-104-298", [[target]]);
    settle(game);
    expect(drawCount(game)).toBe(2);
    expect(game.state.cards[target].zone).toBe("hand");
  });
});
