import { expectAmbush } from "../testing/ambush.ts";
import { describe, expect, it } from "vitest";

import { grim, small, setup, fund, settle } from "../testing/ambush.ts";

describe("Grim Apothecary", () => {
  it("can Ambush during an opponent's turn", () => expectAmbush("unl-021-219"));
  it("Grim Apothecary can return itself after Ambushing", () => {
    const game = setup({ hand: [grim], board: [{ cardId: small, location: "battlefield:0" }] });
    fund(game, grim);
    const id = game.id("p1", grim);
    game.playerOne.play(id, { location: "battlefield:0" });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[id]]);
    settle(game);
    expect(game.state.cards[id].zone).toBe("hand");
  });
  it("Grim Apothecary's optional return may be declined", () => {
    const game = setup({ hand: [grim], board: [{ cardId: small, location: "battlefield:0" }] });
    fund(game, grim);
    const id = game.id("p1", grim);
    game.playerOne.play(id, { location: "battlefield:0" });
    game.playerOne.chooseTargets([[]]);
    settle(game);
    expect(game.state.cards[id].zone).toBe("board");
  });
});
