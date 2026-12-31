import { describe, expect, it } from "vitest";

import { conquer, basic } from "../testing/equipment-triggers.ts";

describe("Warmog's Armor", () => {
  it("Warmog's Armor buffs the conquering unit without buffing the gear", () => {
    const { game, unit, gear } = basic("sfd-108-221");
    conquer(game, unit);
    expect(game.state.cards[unit].buff).toBe(1);
    expect(game.state.cards[gear].buff).toBe(0);
    expect(game.state.players.p1.points).toBe(1);
  });
});
