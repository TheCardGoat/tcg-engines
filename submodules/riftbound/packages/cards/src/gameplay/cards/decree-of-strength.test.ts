import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const decree = "ven-085-166",
  rune = "ogn-126-298",
  mind = "ogn-095-298",
  dual = "ogn-248-298",
  other = "ogn-058-298";
function setup(hand: string[]) {
  return new RiftboundTestEngine({
    p1: { hand: [decree], board: [{ cardId: rune }] },
    p2: { hand },
  });
}

function cast(g: RiftboundTestEngine) {
  g.playerOne.energy(1);
  g.playerOne.play(g.id("p1", decree, "hand"), { targets: [["p2"]] });
  g.settle();
}
describe("Decree of Strength", () => {
  it.each([mind, dual])(
    "reveals the entire hand and recycles the selected Mind card (%s)",
    (chosen) => {
      const g = setup([mind, dual, other]),
        id = g.id("p2", chosen, "hand"),
        original = [...g.playerTwo.state.hand];
      cast(g);
      expect(g.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual(
        original,
      );
      expect(g.state.prompt).toMatchObject({
        type: "selectCards",
        player: "p1",
        public: true,
        min: 1,
        max: 1,
        options: [g.id("p2", mind, "hand"), g.id("p2", dual, "hand")],
      });
      g.playerOne.expectFailure({ type: "chooseCards", cards: [] });
      g.playerOne.expectFailure({ type: "chooseCards", cards: [g.id("p2", other, "hand")] });
      g.playerTwo.expectFailure({ type: "chooseCards", cards: [id] });
      const action = { type: "chooseCards" as const, cards: [id] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.playerTwo.state.deck.at(-1)).toBe(id);
      expect(g.playerTwo.state.hand).toHaveLength(2);
      expect(
        g.state.events.some((e) => e.type === "recycled" && e.player === "p2" && e.amount === 1),
      ).toBe(true);
      expect(g.state.events.some((e) => e.type === "discarded")).toBe(false);
    },
  );
  it.each([[], [other]])(
    "resolves without a choice when no Mind card is present (%j)",
    (...cards) => {
      const g = setup(cards);
      cast(g);
      expect(g.state.prompt).toBeUndefined();
      expect(g.playerTwo.state.hand).toHaveLength(cards.length);
      expect(g.state.events.filter((e) => e.type === "revealed")).toHaveLength(cards.length);
    },
  );
  it("rejects choosing its own controller", () => {
    const g = setup([mind]);
    g.playerOne.energy(1);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", decree, "hand"),
      targets: [["p1"]],
    });
    expect(g.playerOne.state.energy).toBe(1);
    expect(g.state.events.some((e) => e.type === "revealed")).toBe(false);
  });
});
