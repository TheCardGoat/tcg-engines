import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";
import { keyword } from "../../../../engine/src/index.ts";

import { nasus, setup, settle, empower } from "../testing/empower-triggers.ts";

describe("nasus-ascended", () => {
  it.each([false, true])(
    "Nasus scores an extra conquer point only while empowered: %s",
    (active) => {
      const g = setup({ board: [{ cardId: nasus }] }),
        id = g.id("p1", nasus, "board");
      if (active) empower(g, nasus, 8);
      g.playerOne.move([id], "battlefield:0");
      settle(g, true);
      expect(g.state.players.p1.points).toBe(active ? 2 : 1);
      expect(keyword(g.state, g.state.cards[id], "deflect")).toBe(2);
    },
  );
  it("requires Deflect payment for an enemy spell", () => expectDeflectPayment("ven-046-166", 2));
});
