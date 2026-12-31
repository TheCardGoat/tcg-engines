import { describe, expect, it } from "vite-plus/test";
import { releaseMatchConfig, releasePool, verifyReleaseMatch } from "./release-matches.ts";

describe("release match validation", () => {
  const products = ["EB05", "OP18", "ST37", "ST38"];
  it("validates the new Leaders and exercises every card number across rotations", () => {
    const pool = releasePool(products);
    expect(pool.leaders.map((c) => c.id)).toContain("ST37-001");
    const eligible = new Set<string>();
    for (let round = 0; round < 8; round++)
      for (let i = 0; i < pool.leaders.length; i++) {
        const { players } = releaseMatchConfig(pool, round, i);
        for (const player of Object.values(players)) {
          expect(player.mainDeck).toHaveLength(50);
          expect(player.donDeckCount).toBe(10);
          for (const id of player.mainDeck) eligible.add(id);
        }
      }
    expect(eligible).toEqual(new Set(pool.main.map((card) => card.id)));
  });
  it("refuses unknown products and seed indexes outside the selected pool", () => {
    expect(() => releasePool(["UNKNOWN", "OP18"])).toThrow(/UNKNOWN/);
    expect(() => releaseMatchConfig(releasePool(products), 0, 1000)).toThrow(/index/);
  });
  it("finishes a mixed-set game and replays its saved commands", () => {
    const pool = releasePool(products);
    const report = verifyReleaseMatch(pool, 0, 0);
    expect(report.commands).toBeGreaterThan(0);
    expect(report.plays.length).toBeGreaterThan(0);
    expect(["south", "north"]).toContain(report.winner);
  }, 20000);
});
