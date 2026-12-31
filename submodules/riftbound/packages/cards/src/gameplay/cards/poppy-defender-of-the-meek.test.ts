import { expectTankAssignment } from "../testing/keywords.ts";
import { expectAmbush } from "../testing/ambush.ts";
import { describe, expect, it } from "vitest";

import { poppy, unit, small, discipline, setup, fund, priority, cast } from "../testing/ambush.ts";

describe("lets three XP", () => {
  it("lets three XP fund a Reaction at the discounted Energy cost", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { hand: [poppy], xp: 3, board: [{ cardId: small, location: "battlefield:0" }] },
    );
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    priority(game, "p2");
    fund(game, poppy, "p2", 3);
    game.playerTwo.play(game.id("p2", poppy), {
      location: "battlefield:0",
      payAdditional: true,
      costOrder: ["xp"],
    });
    expect(game.state.players.p2).toMatchObject({ xp: 0, energy: 0 });
  });
  it("can be played as a reaction during a showdown", () => expectAmbush("unl-178-219"));
  it("requires combat damage to be assigned to it first", () =>
    expectTankAssignment("unl-178-219"));
});
