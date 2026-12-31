import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";
import { keyword, applyAction } from "../../../../engine/src/index.ts";
import { guardian, setup } from "../testing/vendetta-gear-counts.ts";

describe("plaza-guardian", () => {
  it.each([0, 2, 11])(
    "discounts Plaza Guardian with %i controlled gear and floors Energy at zero",
    (count) => {
      const g = setup(count),
        cost = Math.max(0, 10 - count),
        id = g.id("p1", guardian, "hand");
      if (cost) {
        g.energy("p1", cost - 1);
        g.playerOne.expectFailure({ type: "play", card: id });
        g.energy("p1", 1);
      }
      const action = { type: "play" as const, card: id };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.state.players.p1.energy).toBe(0);
      expect(keyword(g.state, g.state.cards[id], "deflect")).toBe(1);
    },
  );
  it("requires Deflect payment for an enemy spell", () => expectDeflectPayment("ven-064-166", 1));
});
