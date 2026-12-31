import { describe, expect, it } from "vite-plus/test";
import { prm01LucynaKushinadaFreshBeginnings as lucyna } from "@tcg/cyberpunk-cards";
import { CyberpunkTestEngine, P1, P2 } from "../../testing/index.ts";

const min4 = { dieType: "d4", faceValue: 1 } as const;
const min6 = { dieType: "d6", faceValue: 1 } as const;
const min8 = { dieType: "d8", faceValue: 1 } as const;

describe("Lucyna Kushinada — Fresh Beginnings (CR 6.3.1, 11.14.1.4, 11.22)", () => {
  it("uses the same Call effect across the three official printings", () => {
    expect(lucyna.printings.map((p) => p.collectorNumber).sort()).toEqual(["004a", "004b", "028"]);
    expect(lucyna.timingTriggers).toEqual(["call"]);
    expect(lucyna.classifications).toEqual(["Maine's Crew", "Merc", "Netrunner"]);
  });

  for (const [label, dice, count] of [
    ["no Gigs", [], 1],
    ["one min Gig", [min4], 1],
    [
      "a pair of equal non-min Gigs",
      [
        { dieType: "d4", faceValue: 2 },
        { dieType: "d6", faceValue: 2 },
      ],
      1,
    ],
    ["one min Gig and one higher Gig", [min4, { dieType: "d8", faceValue: 2 }], 1],
    ["two min Gigs", [min4, min6], 2],
    ["three min Gigs", [min4, min6, min8], 2],
  ] as const) {
    it("draws exactly " + count + " on Call with " + label, () => {
      const engine = CyberpunkTestEngine.createWithFixture({
        legendArea: [{ card: lucyna, faceDown: true }],
        eddies: 1,
        deck: 20,
        gigArea: [...dice],
      });
      engine.spendAllLegends();
      const before = engine.getHandCount(P1);
      const deckBefore = engine.getCardsInZone("deck", P1).length;
      engine.callLegend(lucyna);
      expect(engine.getHandCount(P1) - before).toBe(count);
      expect(engine.getCardsInZone("deck", P1)).toHaveLength(deckBefore - count);
      expect(engine.getEddies(P1)).toBe(0);
      expect(engine.getState().G.turnMetadata.pendingChoice).toBeUndefined();
    });
  }

  it("counts only friendly Gigs", () => {
    const engine = CyberpunkTestEngine.createWithFixture(
      {
        legendArea: [{ card: lucyna, faceDown: true }],
        eddies: 1,
        deck: 20,
        gigArea: [min6],
      },
      { gigArea: [min4, min8] },
    );
    const p1 = engine.getHandCount(P1),
      p2 = engine.getHandCount(P2);
    engine.callLegend(lucyna);
    expect(engine.getHandCount(P1)).toBe(p1 + 1);
    expect(engine.getHandCount(P2)).toBe(p2);
  });

  it("does not draw when the Call payment fails", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      legendArea: [{ card: lucyna, faceDown: true }],
      eddies: 0,
      deck: 20,
      gigArea: [min4, min6],
    });
    engine.spendAllLegends();
    const before = engine.getHandCount(P1);
    expect(engine.expectFailure(() => engine.callLegend(lucyna)).errorCode).toBe(
      "INSUFFICIENT_EDDIES",
    );
    expect(engine.getHandCount(P1)).toBe(before);
  });
});
