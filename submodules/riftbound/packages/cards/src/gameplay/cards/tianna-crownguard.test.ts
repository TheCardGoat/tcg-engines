import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { tianna, kaisa, setup, conquer, draws } from "../testing/spiritforged-scoring.ts";

describe("Tianna Crownguard", () => {
  it("requires Deflect payment when chosen by an enemy spell", () =>
    expectDeflectPayment("sfd-060-221"));
  it.each(["p2:base", "battlefield:1"] as const)(
    "checks whether Tianna is at a battlefield (%s)",
    (location) => {
      const game = setup({ board: [{ cardId: kaisa }] }, { board: [{ cardId: tianna, location }] });
      conquer(game, game.id("p1", kaisa));
      expect(game.state.players.p1.points).toBe(location === "p2:base" ? 1 : 0);
      expect(draws(game)).toBe(1);
      expect(game.state.players.p1.conqueredThisTurn).toEqual(["battlefield:0"]);
      expect(game.state.players.p1.scored).toEqual(["battlefield:0"]);
    },
  );
});
