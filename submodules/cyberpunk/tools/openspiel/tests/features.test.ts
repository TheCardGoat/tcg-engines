import { describe, expect, it } from "vitest";
import { cyberpunkAdapter } from "../src/cyberpunk-adapter.ts";
import { OBSERVATION_LAYOUT, OBSERVATION_SHAPE, OBSERVATION_SIZE } from "@tcg/cyberpunk-engine";
import { cyberpunkBridgeDeckSpecs } from "../src/decks.ts";

const makeAdapter = () => cyberpunkAdapter({ maxActions: 200 });

describe("observation encoding", () => {
  it("layout blocks sum to the total size", () => {
    const total = Object.values(OBSERVATION_LAYOUT).reduce((sum, block) => sum + block.size, 0);
    expect(total).toBe(OBSERVATION_SIZE);
    expect(OBSERVATION_SHAPE).toEqual([OBSERVATION_SIZE]);
  });

  it("emits finite, viewer-relative tensors for both seats", () => {
    const adapter = makeAdapter();
    const created = adapter.create("obs", {
      decks: [cyberpunkBridgeDeckSpecs[0].id, cyberpunkBridgeDeckSpecs[1].id],
      seed: 7,
    });
    expect(created.terminal).toBe(false);
    const mine = adapter.observation("obs", "p1");
    const theirs = adapter.observation("obs", "p2");
    expect(mine.shape).toEqual(OBSERVATION_SHAPE);
    expect(mine.tensor).toHaveLength(OBSERVATION_SIZE);
    for (const value of mine.tensor) expect(Number.isFinite(value)).toBe(true);
    // The seats differ at least in the active-player and hand blocks.
    expect(mine.tensor).not.toEqual(theirs.tensor);
    expect(mine.string).toContain("hand(p1)");
    expect(theirs.string).toContain("hand(p2)");
    // Only the viewer's own hand is named; the rival hand line is a count.
    expect(mine.string).not.toContain("hand(p2): ");
    adapter.drop("obs");
  });
});
