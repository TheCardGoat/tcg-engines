import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { clone, deathMark, unit, fury, order, settle } from "../testing/shadow-clone.ts";

describe("Death Mark burns", () => {
  it("Death Mark burns three before creating a Clone and supports universal-Power Flow", () => {
    const g = new RiftboundTestEngine({
      p1: {
        deck: Array(8).fill(unit),
        hand: [deathMark],
        board: [
          ...Array.from({ length: 5 }, () => ({ cardId: fury })),
          ...Array.from({ length: 3 }, () => ({ cardId: order })),
        ],
      },
    });
    const spell = g.id("p1", deathMark, "hand"),
      top = g.state.players.p1.deck.slice(0, 3);
    g.energy("p1", 2);
    g.power("p1", fury);
    g.playerOne.play(spell);
    settle(g);
    expect(top.every((id) => g.state.cards[id].zone === "trash")).toBe(true);
    expect(g.ids("p1", clone, "board")).toHaveLength(1);
    g.energy("p1", 1);
    g.power("p1", order, 2);
    g.playerOne.play(spell);
    settle(g);
    expect(g.state.cards[spell].zone).toBe("banished");
    expect(g.ids("p1", unit, "trash")).toHaveLength(6);
    expect(g.ids("p1", clone, "board")).toHaveLength(2);
  });
});
