import { describe, expect, it } from "vite-plus/test";
import { pickDemoFixtures } from "./demo-fixtures";
import { DECK_FIXTURES } from "@tcg/lorcana-cards/practice-decks";

describe("random demo decks", () => {
  it("selects both seats from the available fixture pool", () => {
    const values = [0, 0.999];
    const matchup = pickDemoFixtures(DECK_FIXTURES, () => values.shift() ?? 0);
    expect(matchup.player).toBe(DECK_FIXTURES[0]);
    expect(DECK_FIXTURES.at(-1)).toBe(matchup.opponent);
    expect(matchup.player).not.toBe(matchup.opponent);
  });
  it("allows mirrors and rejects an empty pool", () => {
    expect(pickDemoFixtures(["a", "b"], () => 0)).toEqual({ player: "a", opponent: "a" });
    expect(() => pickDemoFixtures([])).toThrow("No demo decks");
  });
});
