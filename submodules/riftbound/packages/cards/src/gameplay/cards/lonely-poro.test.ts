import { describe, expect, it } from "vitest";

import { poro, unit, kill, setup, cast, draws } from "../testing/death-conditions.ts";

describe("Lonely Poro", () => {
  it.each(["p1:base", "battlefield:0"] as const)(
    "Lonely Poro draws when dying alone at %s",
    (location) => {
      const game = setup({ hand: [kill], board: [{ cardId: poro, location }] });
      cast(game, kill, [[game.id("p1", poro)]]);
      expect(draws(game)).toBe(1);
    },
  );
  it("a surviving friendly unit prevents Lonely Poro's trigger", () => {
    const game = setup({ hand: [kill], board: [{ cardId: poro }, { cardId: unit }] });
    cast(game, kill, [[game.id("p1", poro)]]);
    expect(draws(game)).toBe(0);
  });
});
