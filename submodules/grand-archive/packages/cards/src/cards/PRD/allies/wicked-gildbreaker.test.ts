import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { wickedGildbreaker } from "./wicked-gildbreaker.ts";
import { it, expect } from "vitest";

/** @covers YZQ8JOHehb-a1 */
/** @covers YZQ8JOHehb-a2 */
for (const n of [7, 8, 9, 10])
  it(`distinguishes entry and continuous influence thresholds across opponents, influence=${n}`, () => {
    const { game, p, r, stat, object, pay, pass } = pantheon(wickedGildbreaker, {
      reserve: 11,
      zones: { hand: [wickedGildbreaker] },
      second: { hand: copies(4) },
      third: { hand: copies(n - 3), memory: copies(3) },
    });
    const source = p.card(wickedGildbreaker);
    p.activate(source, { reservePayment: pay(3) });
    pass();
    const bonus = Number(n >= 8),
      names = grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).map(
        (k) => k.name,
      );
    expect(object(source).counters.buff ?? 0).toBe(bonus);
    expect(stat(source, "power")).toBe(2 + bonus);
    expect(names.includes("stealth")).toBe(n >= 9);
    expect(names.includes("vigor")).toBe(n >= 9);
    expect(r.zone("hand").length + r.zone("memory").length).toBe(n);
  });
