import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";
import { keyword } from "../../../../engine/src/queries.ts";
import { paws, setup, activate } from "../testing/empower.ts";

describe("serene-ascetic", () => {
  it.each([[paws, 7]] as const)(
    "pays %s's energy cost and activates its continuous bonuses",
    (card, energy) => {
      const g = setup(card),
        id = g.id("p1", card, "board");
      g.playerOne.expectFailure({ type: "activate", card: id, ability: 0 });
      activate(g, card, energy);
      expect(g.state.players.p1.energy).toBe(0);
      expect(g.state.cards[id].empowered).toBe(true);
      expect(might(g.state, g.state.cards[id])).toBe(7);
      expect(keyword(g.state, g.state.cards[id], "deflect")).toBe(1);
      expect(keyword(g.state, g.state.cards[id], "shield")).toBe(0);
      const before = g.state;
      g.playerOne.expectFailure({ type: "activate", card: id, ability: 0 });
      expect(g.state).toEqual(before);
    },
  );
  it("requires Deflect payment", () => expectDeflectPayment("ven-043-166"));
});
