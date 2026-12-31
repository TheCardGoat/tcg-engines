import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import { design, unit, setup, settle, cast } from "../testing/flow.ts";

describe("Iterative Design", () => {
  it("Iterative Design plays one exhausted 3-Might Mech at base", () => {
    const game = setup({ trash: [design] });
    const card = cast(game, design, "trash");
    game.playerOne.chooseLocation("p1:base");
    settle(game);
    expect(game.state.cards[card].zone).toBe("banished");
    const token = Object.values(game.state.cards).find((c) => c.cardId === "token:mech")!;
    expect(token).toMatchObject({ zone: "board", location: "p1:base", ready: false });
    expect(might(game.state, token)).toBe(3);
  });
  it("lets its controller play the Mech at a controlled battlefield", () => {
    const game = setup({ trash: [design], board: [{ cardId: unit, location: "battlefield:0" }] });
    cast(game, design, "trash");
    expect(game.state.prompt).toMatchObject({ type: "token", player: "p1" });
    game.playerOne.chooseLocation("battlefield:0");
    settle(game);
    const mech = game.id("p1", "token:mech", "board");
    expect(game.state.cards[mech]).toMatchObject({ location: "battlefield:0", ready: false });
  });
});
