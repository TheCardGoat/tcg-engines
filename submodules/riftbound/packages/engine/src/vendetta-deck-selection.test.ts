import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
const rush = "ven-156-166",
  clairvoyance = "ven-056-166",
  rune = "ogn-089-298";
const deck = [
  "ogn-219-298",
  "ogn-044-298",
  "ogn-088-298",
  "ogn-058-298",
  "ogn-104-298",
  "ogn-146-298",
];
function setup(card: string, cards = deck, flow = false) {
  const g = new RiftboundTestEngine(
    {
      p1: {
        hand: flow ? [] : [card],
        trash: flow ? [card] : [],
        deck: cards,
        board: Array.from({ length: 10 }, () => ({ cardId: rune })),
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  const original = g.playerOne.state.deck;
  g.playerOne.energy(flow ? 2 : card === rush ? 1 : 7);
  if (flow) g.playerOne.power(rune);
  g.playerOne.play(g.id("p1", card, flow ? "trash" : "hand"));
  g.settle({ triggerOrder: "listed" });
  return { g, original };
}

describe("Vendetta deck selection", () => {
  it("Predicts five, reorders kept cards, then draws two", () => {
    const { g, original } = setup(clairvoyance);
    expect(g.state.prompt).toMatchObject({
      type: "inspectDeck",
      cards: original.slice(0, 5),
      max: 5,
    });
    expect(g.playerOne.state.hand).toHaveLength(0);
    g.playerOne.chooseCards(original.slice(0, 2), {
      order: [original[4], original[3], original[2]],
    });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toEqual([original[4], original[3]]);
    expect(g.playerOne.state.deck.slice(0, 2)).toEqual([original[2], original[5]]);
    expect(new Set(g.playerOne.state.deck.slice(2))).toEqual(new Set(original.slice(0, 2)));
  });
  it("can recycle all five before drawing", () => {
    const { g, original } = setup(clairvoyance);
    g.playerOne.chooseCards(original.slice(0, 5));
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand[0]).toBe(original[5]);
    expect(g.playerOne.state.hand).toHaveLength(2);
  });
  it.each([false, true])(
    "draws a chosen card and trashes only the inspected remainder (Flow=%s)",
    (flow) => {
      const { g, original } = setup(rush, deck, flow);
      const action = { type: "chooseCards" as const, cards: [original[1]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.hand).toEqual([original[1]]);
      expect(g.playerOne.state.deck).toEqual(original.slice(3));
      for (const id of [original[0], original[2]]) expect(g.card(id).zone).toBe("trash");
      expect(g.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
      expect(g.state.events.some((e) => e.type === "discarded" || e.type === "burnout")).toBe(
        false,
      );
      expect(g.id("p1", rush, flow ? "banished" : "trash")).toBeTruthy();
    },
  );
  it("allows declining the draw and trashes all three", () => {
    const { g, original } = setup(rush);
    g.playerOne.chooseCards([]);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(0);
    expect(g.playerOne.state.deck).toEqual(original.slice(3));
    for (const id of original.slice(0, 3)) expect(g.card(id).zone).toBe("trash");
  });
  it.each([{ cards: [] }, { cards: [deck[0]] }])(
    "does not Burn out when inspecting a short deck $cards",
    ({ cards }) => {
      const { g, original } = setup(rush, cards);
      if (g.state.prompt) g.playerOne.chooseCards([]);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.deck).toHaveLength(0);
      for (const id of original) expect(g.card(id).zone).toBe("trash");
      expect(g.state.events.some((e) => e.type === "burnout")).toBe(false);
    },
  );
  it("keeps choices private and rejects uninspected or multiple selections", () => {
    const { g, original } = setup(rush);
    expect(projectGame(g.state, "p2").choiceCards).toBeUndefined();
    for (const cards of [[original[3]], original.slice(0, 2)])
      g.playerOne.expectFailure({ type: "chooseCards", cards });
  });
});
