import { describe, expect, it } from "vitest";

import { wheel, unit, stun, setup, settle, cast, drawCount } from "../testing/targeting-events.ts";

describe("Spirit Wheel", () => {
  it.each([true, false])("Spirit Wheel pays or declines its optional cost (pay=%s)", (payCost) => {
    const game = setup({ hand: [stun], board: [{ cardId: wheel }, { cardId: unit }] });
    cast(game, stun, [[game.id("p1", unit, "board")]]);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    if (payCost) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
      game.energy("p1", 1);
    }
    game.playerOne.chooseTargets([], { payCost });
    settle(game);
    expect(drawCount(game)).toBe(payCost ? 1 : 0);
    expect(game.state.cards[game.id("p1", wheel)].ready).toBe(!payCost);
  });
});
