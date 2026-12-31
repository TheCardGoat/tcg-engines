import { expectAmbush } from "../testing/ambush.ts";
import { describe, expect, it } from "vitest";

import { vi, small, setup, settle } from "../testing/ambush.ts";

describe("Vi stuns", () => {
  it("Vi stuns an enemy here when attacking", () => {
    const game = setup(
      { board: [{ cardId: vi }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p2", small);
    game.playerOne.move([game.id("p1", vi)], "battlefield:0");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[id]]);
    settle(game);
    expect(game.state.cards[id].stunned).toBe(true);
  });
  it("can be played as a reaction during a showdown", () => expectAmbush("unl-176-219"));
});
