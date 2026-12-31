import { expect, test } from "bun:test";
import { cards, starterDecks } from "../index";

// These are the deck composition rules that can be checked against the public starter catalog.
for (const deck of starterDecks) {
  test(`p24 · ${deck.name} has one seeker, six distinct agents and thirty other cards within copy limits`, () => {
    const list = [deck.seeker, ...deck.cards].map((id) => cards[id]);
    const agents = list.filter((c) => c.type === "agent");
    const others = list.filter((c) => ["source", "moment", "obstacle"].includes(c.type));
    expect(list).toHaveLength(37);
    expect(list.filter((c) => c.type === "seeker")).toHaveLength(1);
    expect(agents).toHaveLength(6);
    expect(new Set(agents.map((c) => JSON.stringify([c.name, c.subtitle]))).size).toBe(6);
    expect(others).toHaveLength(30);
    for (const copies of Map.groupBy(others, (c) => c.name).values()) {
      expect(copies.length).toBeLessThanOrEqual(2);
    }
  });
}
