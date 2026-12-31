import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const wyvern = "rad-092-167",
  rune = "ogn-126-298",
  mobilize = "ogn-134-298",
  catalyst = "ogn-138-298",
  retreat = "ogn-104-298";
const resources = () => Array.from({ length: 10 }, () => ({ cardId: rune }));

describe("Seraphic Wyvern's channel replacement", () => {
  it.each([1, 2])("adds one exhausted rune per Wyvern during the channel phase: %s", (copies) => {
    const g = new RiftboundTestEngine({
      p1: {
        runeDeck: Array(8).fill(rune),
        board: Array.from({ length: copies }, () => ({ cardId: wyvern })),
      },
    });
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.settle();
    const runes = g.ids("p1", rune, "board").map((id) => g.card(id));
    expect(runes).toHaveLength(2 + copies);
    expect(runes.filter((c) => c.ready)).toHaveLength(2);
  });
  it("does not affect the opponent's channel phase", () => {
    const g = new RiftboundTestEngine({
      p1: { board: [{ cardId: wyvern }] },
      p2: { runeDeck: Array(8).fill(rune) },
    });
    g.playerOne.endTurn();
    g.settle();
    const runes = g.ids("p2", rune, "board").map((id) => g.card(id));
    expect(runes).toHaveLength(2);
    expect(runes.every((c) => c.ready)).toBe(true);
  });
  it.each([
    [mobilize, 2, 1, 0],
    [mobilize, 2, 1, 1],
    [mobilize, 2, 1, 2],
    [catalyst, 4, 2, 1],
    [catalyst, 4, 2, 2],
    [catalyst, 4, 2, 3],
  ] as const)(
    "preserves the original %s channel result with %s Energy, %s requested, %s available",
    (spell, energy, requested, available) => {
      const g = new RiftboundTestEngine({
        p1: {
          hand: [spell],
          runeDeck: Array(available).fill(rune),
          board: [...resources(), { cardId: wyvern }],
        },
      });
      const runeDeck = [...g.playerOne.state.runeDeck];
      g.playerOne.energy(energy);
      const action = { type: "play" as const, card: g.id("p1", spell, "hand") };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.playerOne.state.runeDeck).toHaveLength(0);
      for (const id of runeDeck) expect(g.card(id)).toMatchObject({ zone: "board", ready: false });
      expect(g.playerOne.state.hand).toHaveLength(available < requested ? 1 : 0);
    },
  );
  it("checks live Rules Text when a channel instruction resolves", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [mobilize, retreat],
        runeDeck: [rune, rune],
        board: [...resources(), { cardId: wyvern }],
      },
    });
    const id = g.id("p1", wyvern, "board");
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", mobilize, "hand"));
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[id]] });
    g.settle();
    // Retreat channels one exhausted rune; Mobilize channels the other, without a bonus.
    expect(g.card(id).zone).toBe("hand");
    expect(g.playerOne.state.hand).toHaveLength(1);
    expect(g.playerOne.state.runeDeck).toHaveLength(0);
  });
});
