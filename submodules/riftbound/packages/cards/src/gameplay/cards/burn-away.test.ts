import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  burn,
  dog,
  unit,
  gear,
  rune,
  resources,
  settle,
} from "../testing/radiance-punch-crasher-shield-burn.ts";

describe("Burn Away", () => {
  it.each(["threeMight", "fourMight", "gear"] as const)(
    "banishes a legal object then Burns two: %s",
    (kind) => {
      const targetCard = kind === "gear" ? gear : dog,
        g = new RiftboundTestEngine({
          p1: { hand: [burn], deck: [unit, unit, unit], board: resources() },
          p2: { board: [{ cardId: targetCard, buff: kind === "fourMight" ? 1 : 0 }] },
        }),
        target = g.id("p2", targetCard, "board"),
        top = g.state.players.p1.deck.slice(0, 2);
      g.energy("p1", 3);
      g.power("p1", rune, 1);
      const action = { type: "play" as const, card: g.id("p1", burn, "hand"), targets: [[target]] };
      if (kind === "fourMight") {
        g.playerOne.expectFailure(action);
        expect(g.state.players.p1.deck).toHaveLength(3);
        return;
      }
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[target].zone).toBe("banished");
      for (const id of top) expect(g.state.cards[id].zone).toBe("trash");
      expect(g.ids("p2", "unl-t02", "board")).toHaveLength(0);
      expect(g.state.players.p1.deck).toHaveLength(1);
    },
  );
  it("still Burns two if its chosen unit returns to hand in response", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [burn], deck: [unit, unit, unit], board: resources() },
      p2: { hand: ["ogn-104-298"], board: [...resources(), { cardId: dog }] },
    });
    const target = g.id("p2", dog, "board"),
      top = g.state.players.p1.deck.slice(0, 2);
    g.energy("p1", 3);
    g.power("p1", rune, 1);
    g.playerOne.play(g.id("p1", burn, "hand"), { targets: [[target]] });
    if (g.state.priority !== "p2") g.pass();
    g.energy("p2", 1);
    g.playerTwo.play(g.id("p2", "ogn-104-298", "hand"), { targets: [[target]] });
    settle(g);
    expect(g.state.cards[target].zone).toBe("hand");
    for (const id of top) expect(g.state.cards[id].zone).toBe("trash");
  });
});
