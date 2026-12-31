import { describe, expect, it } from "vitest";
import {
  OBSERVATION_LAYOUT,
  OBSERVATION_SHAPE,
  OBSERVATION_SIZE,
  encodeObservation,
  encodeObservationString,
} from "../src/features.ts";
import { PLAYER_FEATURES } from "../src/features.ts";
import { riftboundAdapter } from "../src/riftbound-adapter.ts";
import { tinyDeck, tinyDeckUniqueSide } from "./fixtures.ts";

const playerHistogramSlice = (tensor: number[], player: "p1" | "p2"): number[] => {
  const offset = OBSERVATION_LAYOUT.players.offset + (player === "p1" ? 0 : PLAYER_FEATURES) + 16;
  return tensor.slice(offset, offset + 8);
};

describe("observation encoding", () => {
  it("has a fixed shape at every reachable step", () => {
    const adapter = riftboundAdapter();
    adapter.create("f1", { decks: [tinyDeck], test: true, seed: 11 });
    expect(OBSERVATION_SHAPE).toEqual([OBSERVATION_SIZE]);
    for (let step = 0; step < 40; step++) {
      const entries = adapter.legal("f1");
      if (!entries.length) break;
      for (const viewer of ["p1", "p2"] as const) {
        const tensor = encodeObservation(adapter.peek("f1"), viewer);
        expect(tensor).toHaveLength(OBSERVATION_SIZE);
        for (const value of tensor) expect(Number.isFinite(value)).toBe(true);
      }
      if (!adapter.apply("f1", entries[0].slot).terminal && step >= 39) break;
    }
    adapter.drop("f1");
  });

  it("never encodes the opponent's hand identities", () => {
    const adapter = riftboundAdapter();
    adapter.create("f2", { decks: [tinyDeckUniqueSide, tinyDeck], test: true, seed: 5 });
    const state = adapter.peek("f2");
    const p1Hand = state.players.p1.hand.map((id) => state.cards[id].cardId);
    const p2Hand = state.players.p2.hand.map((id) => state.cards[id].cardId);
    // The fixture guarantees a card unique to one side.
    const uniqueToP1 = p1Hand.find((cardId) => !p2Hand.includes(cardId));
    const uniqueToP2 = p2Hand.find((cardId) => !p1Hand.includes(cardId));
    expect(uniqueToP1 || uniqueToP2).toBeDefined();

    const forP1 = encodeObservationString(state, "p1");
    const forP2 = encodeObservationString(state, "p2");
    if (uniqueToP2) expect(forP1).not.toContain(uniqueToP2);
    if (uniqueToP1) expect(forP2).not.toContain(uniqueToP1);

    // Histogram blocks: viewer sees only their own hand cost distribution.
    expect(playerHistogramSlice(encodeObservation(state, "p1"), "p2")).toEqual(
      Array.from({ length: 8 }, () => 0),
    );
    expect(playerHistogramSlice(encodeObservation(state, "p2"), "p1")).toEqual(
      Array.from({ length: 8 }, () => 0),
    );
    expect(playerHistogramSlice(encodeObservation(state, "p2"), "p2").some((v) => v > 0)).toBe(
      true,
    );
    adapter.drop("f2");
  });

  it("produces different tensors for different viewers", () => {
    const adapter = riftboundAdapter();
    adapter.create("f3", { decks: [tinyDeckUniqueSide, tinyDeck], test: true, seed: 5 });
    expect(JSON.stringify(encodeObservation(adapter.peek("f3"), "p1"))).not.toBe(
      JSON.stringify(encodeObservation(adapter.peek("f3"), "p2")),
    );
    adapter.drop("f3");
  });
});
