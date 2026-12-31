import { expect, test } from "vite-plus/test";
import { edgeHandLayout, tabletopFanSlot } from "./hand-fan";

test("edge hands reserve only their visible card area at different card sizes", () => {
  for (const height of [80, 140, 210]) {
    for (const rival of [false, true]) {
      const edge = edgeHandLayout(height, rival);
      expect(edge.visible + edge.clipped).toBeCloseTo(height);
      expect(edge.visible).toBeGreaterThanOrEqual(height / 2);
      expect(edge.visible + edge.clearance).toBeLessThan(height);
    }
  }
});

test("fan maintains card size and symmetric reachable centers in narrow and wide hands", () => {
  for (const span of [280, 600, 900]) {
    for (const count of [1, 4, 7, 12, 20]) {
      const slots = Array.from({ length: count }, (_, i) => tabletopFanSlot(i, count, 126, span));
      expect(slots[0]!.x).toBeCloseTo(-slots.at(-1)!.x);
      expect(slots[0]!.x - 63).toBeGreaterThanOrEqual(-span / 2);
      expect(slots.at(-1)!.x + 63).toBeLessThanOrEqual(span / 2);
      for (let i = 1; i < count; i++) expect(slots[i]!.x).toBeGreaterThan(slots[i - 1]!.x);
    }
  }
});
