import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, keyword } from "../../../../engine/src/index.ts";
const dragon = "ven-116-166",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  rune = "ogn-089-298",
  stupefy = "ogn-095-298",
  mirror = "unl-200-219",
  recall = "ven-052-166";
function setup(card = unit, buff = 0) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [dragon, stupefy, mirror, recall],
        board: [{ cardId: card, buff }, ...Array.from({ length: 18 }, () => ({ cardId: rune }))],
      },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
function cast(g: RiftboundTestEngine, card: string, id: string, from: "hand" | "trash" = "hand") {
  const cost = getGameplayCard(card).cost;
  g.energy("p1", cost.energy);
  if (cost.power) g.power("p1", rune, cost.power);
  const action = { type: "play" as const, card: g.id("p1", card, from), targets: [[id]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  settle(g);
}
describe("Dragon Form", () => {
  it.each([false, true])(
    "evaluates Mighty keywords after all modifiers, penalty: %s",
    (penalty) => {
      const fiora = "ogn-232-298",
        g = setup(fiora),
        id = g.id("p1", fiora, "board");
      if (penalty) cast(g, stupefy, id);
      cast(g, dragon, id);
      expect(might(g.state, g.state.cards[id])).toBe(penalty ? 4 : 5);
      expect(keyword(g.state, g.state.cards[id], "deflect")).toBe(penalty ? 0 : 1);
      expect(keyword(g.state, g.state.cards[id], "ganking")).toBe(penalty ? 0 : 1);
    },
  );

  it.each([unit, big])("sets %s base Might to five, and expires at turn end", (card) => {
    const g = setup(card),
      id = g.id("p1", card, "board");
    const before = might(g.state, g.state.cards[id]);
    cast(g, dragon, id);
    expect(might(g.state, g.state.cards[id])).toBe(5);
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(before);
  });
  it.each([0, 1])("retains a buff of %i and an existing negative modifier", (buff) => {
    const g = setup(unit, buff),
      id = g.id("p1", unit, "board");
    cast(g, stupefy, id);
    cast(g, dragon, id);
    expect(might(g.state, g.state.cards[id])).toBe(4 + buff);
    expect(g.state.cards[id].buff).toBe(buff);
  });
  it("plays again with Flow without stacking base Might, then banishes the spell", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    cast(g, dragon, id);
    const spell = g.id("p1", dragon, "trash");
    cast(g, dragon, id, "trash");
    expect(might(g.state, g.state.cards[id])).toBe(5);
    expect(g.state.cards[spell].zone).toBe("banished");
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("does not copy the trait-layer replacement into a Reflection", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    cast(g, dragon, id);
    cast(g, mirror, id);
    const copy = Object.values(g.state.cards).find(
      (c) => c.cardId === "unl-t06" && c.zone === "board",
    )!;
    expect(might(g.state, copy)).toBe(4);
    expect(might(g.state, g.state.cards[id])).toBe(5);
  });
  it("clears the replacement on leaving play, before the unit is replayed", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    cast(g, dragon, id);
    g.energy("p1", 1);
    g.power("p1", rune);
    g.playerOne.play(g.id("p1", recall, "hand"), { modes: [0], targets: [[id]] });
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(4);
    g.energy("p1", getGameplayCard(unit).cost.energy);
    g.playerOne.play(id);
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(4);
  });
});
