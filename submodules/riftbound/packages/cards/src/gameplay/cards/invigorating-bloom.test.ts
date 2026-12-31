import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import { bloom, unit, runes, settle, fund } from "../testing/radiance-calm-support.ts";

describe("Bloom", () => {
  it("Bloom's entry bonus enables its Mighty exhaust payment immediately", () => {
    const g = new RiftboundTestEngine({
        p1: {
          hand: [bloom],
          board: [{ cardId: unit }, ...Array.from({ length: 3 }, () => ({ cardId: runes.calm }))],
        },
      }),
      target = g.id("p1", unit, "board");
    fund(g, bloom);
    g.playerOne.play(g.id("p1", bloom, "hand"));
    settle(g);
    g.playerOne.chooseTargets([[target]]);
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(7);
    const gear = g.id("p1", bloom, "board"),
      action = { type: "activate" as const, card: gear, ability: 0, costs: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[target].ready).toBe(false);
    expect(g.state.cards[gear].ready).toBe(false);
    expect(g.state.players.p1.hand).toHaveLength(1);
    g.playerOne.endTurn();
    expect(might(g.state, g.state.cards[target])).toBe(4);
  });
  it("Bloom rejects insufficient Might, exhausted units, and enemy payments", () => {
    const g = new RiftboundTestEngine({
        p1: {
          board: [{ cardId: bloom }, { cardId: unit }, { cardId: unit, buff: 1, ready: false }],
        },
        p2: { board: [{ cardId: unit, buff: 1 }] },
      }),
      card = g.id("p1", bloom, "board");
    for (const paid of [...g.ids("p1", unit, "board"), g.id("p2", unit, "board")])
      g.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[paid]] });
    expect(g.state.cards[card].ready).toBe(true);
  });
});
