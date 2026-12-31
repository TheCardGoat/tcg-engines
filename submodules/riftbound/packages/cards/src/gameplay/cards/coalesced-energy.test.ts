import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const card = "rad-016-167",
  rune = "ogn-007-298";
function setup(n = 6, deck = 2) {
  return new RiftboundTestEngine({
    p1: {
      board: [
        { cardId: card },
        ...Array.from({ length: n }, (_, i) => ({ cardId: rune, ready: i % 2 === 0 })),
      ],
      runeDeck: Array.from({ length: deck }, () => rune),
    },
    p2: { board: [{ cardId: rune }] },
  });
}

function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle();
}
function runes(g: RiftboundTestEngine) {
  return g.ids("p1", rune, "board");
}
describe("Coalesced Energy", () => {
  it("recycles ready and exhausted friendly runes before channeling four exhausted", () => {
    const g = setup(),
      old = runes(g),
      enemy = g.id("p2", rune, "board"),
      top = [...g.playerOne.state.runeDeck];
    end(g);
    expect(g.state.prompt?.type).toBe("recycleOrder");
    expect(runes(g)).toEqual(old);
    const action = { type: "chooseCards" as const, cards: [...old].reverse() };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(runes(g)).toHaveLength(4);
    for (const id of runes(g)) expect(g.card(id).ready).toBe(false);
    for (const id of top) expect(g.card(id).zone).toBe("board");
    expect(g.playerOne.state.runeDeck).toHaveLength(4);
    expect(g.card(enemy).zone).toBe("board");
  });
  it("does not trigger at the opponent's ending", () => {
    const g = setup(0, 8);
    end(g);
    expect(runes(g)).toHaveLength(4);
    const old = runes(g),
      recycles = g.state.events.filter((e) => e.type === "recycled").length;
    end(g);
    expect(g.state.prompt).toBeUndefined();
    expect(runes(g)).toEqual(expect.arrayContaining(old));
    expect(runes(g)).toHaveLength(6); // The following Beginning Phase channels two normally.
    expect(g.state.events.filter((e) => e.type === "recycled")).toHaveLength(recycles);
  });
  it("channels from the existing rune deck when no runes can be recycled", () => {
    const g = setup(0, 5);
    end(g);
    expect(runes(g)).toHaveLength(4);
    expect(g.playerOne.state.runeDeck).toHaveLength(1);
  });
  it("channels only available runes without drawing for a shortfall", () => {
    const g = setup(1, 0),
      hand = g.playerOne.state.hand.length;
    end(g);
    expect(runes(g)).toHaveLength(1);
    expect(g.card(runes(g)[0]).ready).toBe(false);
    expect(g.playerOne.state.hand).toHaveLength(hand);
  });
});
