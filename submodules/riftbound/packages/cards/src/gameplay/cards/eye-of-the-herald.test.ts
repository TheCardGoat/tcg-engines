import { describe, expect, it } from "vitest";

import { settle, basic } from "../testing/equipment-triggers.ts";

describe("Eye of the Herald", () => {
  it("Eye of the Herald triggers once for its unit's movement and places an exhausted Recruit there", () => {
    const { game, unit } = basic("sfd-153-221");
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(0);
    game.playerOne.move([unit], "battlefield:0");
    expect(game.state.chain[0].source.id).toBe(unit);
    settle(game);
    const tokens = game.ids("p1", "ogn-271-298", "board");
    expect(tokens).toHaveLength(1);
    expect(game.state.cards[tokens[0]]).toMatchObject({ location: "battlefield:0", ready: false });
  });
});
