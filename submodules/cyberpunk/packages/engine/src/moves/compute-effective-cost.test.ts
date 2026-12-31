import { describe, expect, it } from "vite-plus/test";
import { createMockUnit } from "../testing/card-mocks.ts";
import { CyberpunkTestEngine, P1 } from "../testing/test-engine.ts";
import { computeEffectiveCost } from "./compute-effective-cost.ts";

describe("CR 11.11.3 play cost floor", () => {
  it("does not reduce the amount paid below one, even without a printed minimum", () => {
    const card = {
      ...createMockUnit({ cost: 3 }),
      costModifier: { reducer: "flat" as const, amount: 5, min: 0 },
    };
    const engine = CyberpunkTestEngine.createWithFixture({ hand: [card], eddies: 1 });
    const id = engine.findCardId(card, "hand", P1);
    expect(computeEffectiveCost(engine.getState(), id, P1)).toBe(1);
    engine.playCard(card, { as: P1 });
    expect(engine.getEddies(P1)).toBe(0);
  });
});
