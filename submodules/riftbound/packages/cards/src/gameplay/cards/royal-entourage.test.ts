import { describe, expect, it } from "vitest";

import { card, legend, setup, settle, play } from "../testing/spiritforged-utility.ts";

describe("Royal Entourage", () => {
  it("can ready an exhausted legend", () => {
    const game = setup({ hand: [card(39)], legend });
    const target = game.id("p1", legend, "legend");
    game.playerOne.activate(target, 0);
    expect(game.state.cards[target].ready).toBe(false);
    play(game, card(39));
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    game.playerOne.chooseOption(0);
    settle(game);
    expect(game.state.cards[target].ready).toBe(true);
  });
  it.each(["p1", "p2"] as const)("Royal Entourage targets and exhausts %s's legend", (player) => {
    const game = setup({ hand: [card(39)], legend }, { legend });
    play(game, card(39));
    const target = game.id(player, legend, "legend");
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p1", card(39))]] });
    game.playerOne.chooseTargets([[target]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[target].ready).toBe(true);
    settle(game);
    expect(game.state.prompt?.type).toBe("choice");
    game.playerOne.chooseOption(1);
    settle(game);
    expect(game.state.cards[target].ready).toBe(false);
  });
});
