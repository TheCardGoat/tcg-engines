import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";
import { ksante, rune, resources, settle } from "../testing/ksante-courageous-portal.ts";
describe("K’Sante, Courageous", () => {
  it("gains Shield while defending", () => expectCombatMightKeyword("rad-086-167", "shield", 2));
  it.each([false, true])("has Shield 2 and can Accelerate: %s", (accelerate) => {
    const g = new RiftboundTestEngine({ p1: { hand: [ksante], board: resources() } });
    g.energy("p1", accelerate ? 6 : 5);
    if (accelerate) g.power("p1", rune, 1);
    g.playerOne.play(g.id("p1", ksante, "hand"), { accelerate });
    const id = g.id("p1", ksante, "board");
    expect(g.state.cards[id].ready).toBe(accelerate);
    expect(keyword(g.state, g.state.cards[id], "shield")).toBe(2);
  });
  it.each([ksante, "rad-086a-167", "rad-178-167"])(
    "channels a ready rune on hold, before normal channeling: %s",
    (cardId) => {
      const g = new RiftboundTestEngine(
        { p1: { runeDeck: Array(5).fill(rune), board: [{ cardId, location: "battlefield:0" }] } },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      settle(g);
      expect(g.ids("p1", rune, "board")).toHaveLength(3);
      for (const id of g.ids("p1", rune, "board")) expect(g.state.cards[id].ready).toBe(true);
    },
  );
});
