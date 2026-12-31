import { describe, expect, it } from "vitest";
import { applyAction, deckIssues } from "@tcg/riftbound-engine";
import {
  createRiftboundDemo,
  decideRiftboundBot,
  RIFTBOUND_DEMO_DECK,
  riftboundDecider,
  riftboundActionLabel,
} from "./practice";
import { projectRiftboundPractice } from "./practice-projection";

describe("guest Riftbound demo", () => {
  it("identifies the source of a harmful effect replacement", () => {
    const state = createRiftboundDemo(17);
    const source = state.players.p1.hand[0]!;
    state.prompt = {
      type: "harmReplacement",
      player: "p1",
      unit: source,
      change: { type: "stun" },
      options: [{ id: "test", source, kind: "replaceWithMight", amount: 2 }],
    };
    expect(
      riftboundActionLabel(state, { type: "chooseHarmReplacement", replacement: "test" }),
    ).toContain("Apply replacement from ");
    expect(
      riftboundActionLabel(state, { type: "chooseHarmReplacement", replacement: "test" }),
    ).not.toContain(source);
  });
  it("uses a legal full deck and exposes only the player's opening hand", () => {
    expect(deckIssues(RIFTBOUND_DEMO_DECK)).toEqual([]);
    const state = createRiftboundDemo(17);
    const board = projectRiftboundPractice(state);
    expect(
      Object.values(board.cards).filter((card) => card.zone === "hand" && card.ownerId === "p1"),
    ).toHaveLength(4);
    expect(
      Object.values(board.cards)
        .filter((card) => card.zone === "hand" && card.ownerId === "p2")
        .every((card) => card.face === "down" && card.cardId === ""),
    ).toBe(true);
    for (const id of [...state.players.p1.deck, ...state.players.p2.deck, ...state.players.p2.hand])
      expect(board.cards[id]).toBeUndefined();
  });

  it.each([1, 17, 119])(
    "finishes a legal duel with the demo opponent (seed %i)",
    (seed) => {
      let state = createRiftboundDemo(seed);
      let moves = 0;
      while (!state.winner && moves++ < 2000) {
        const result = applyAction(state, riftboundDecider(state), decideRiftboundBot(state));
        if (!result.ok) throw new Error(result.error);
        state = result.state;
      }
      expect(state.winner).toBeDefined();
      expect(state.events.some((event) => event.type === "conquer")).toBe(true);
      expect(projectRiftboundPractice(state).terminal?.winnerId).toBe(state.winner);
    },
    15000,
  );
});
