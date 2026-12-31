import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";
import { life, unit, setup, settle } from "../testing/radiance-calm-spells.ts";

describe("Life from Stone", () => {
  it("Life from Stone draws and channels exhausted after paying the exhaust cost", () => {
    const g = setup(),
      paid = g.id("p1", unit, "board"),
      top = g.state.players.p1.deck[0],
      channel = g.state.players.p1.runeDeck[0];
    g.energy("p1", 1);
    const action = { type: "play" as const, card: g.id("p1", life, "hand"), costs: [[paid]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[paid].ready).toBe(false);
    expect(g.state.cards[top].zone).toBe("hand");
    expect(g.state.cards[channel]).toMatchObject({ zone: "board", ready: false });
  });
});
