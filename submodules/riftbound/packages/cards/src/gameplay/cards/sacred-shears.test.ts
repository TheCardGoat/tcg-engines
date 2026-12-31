import { describe, expect, it } from "vitest";

import { play, basic } from "../testing/equipment-triggers.ts";

describe("Sacred Shears", () => {
  it("Sacred Shears preserves its granted Deathknell through detachment on death", () => {
    const { game, unit, gear } = basic("sfd-172-221", ["ogn-229-298"]);
    play(game, "ogn-229-298", [[unit]]);
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.cards[unit].zone).toBe("trash");
    expect(game.state.cards[gear]).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
  });
});
