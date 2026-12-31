import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { musicians, hammer, unit, setup, settle } from "../testing/vendetta-calm-support.ts";

describe("Field Musicians", () => {
  it.each(["self", "friendly", "enemy"] as const)("gives +3 Might to %s for the turn", (who) => {
    const game = setup(
        { hand: [musicians], board: [{ cardId: unit }] },
        { board: [{ cardId: unit }] },
      ),
      self = game.id("p1", musicians, "hand");
    game.energy("p1", 4);
    game.playerOne.play(self);
    const target = who === "self" ? self : game.id(who === "friendly" ? "p1" : "p2", unit, "board"),
      original = who === "self" ? 3 : 4;
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(original + 3);
    game.playerOne.endTurn();
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(original);
  });
  it("cannot choose a gear", () => {
    const game = setup({ hand: [musicians], board: [{ cardId: hammer }] });
    game.energy("p1", 4);
    game.playerOne.play(game.id("p1", musicians, "hand"));
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", hammer, "board")]],
    });
  });
});
