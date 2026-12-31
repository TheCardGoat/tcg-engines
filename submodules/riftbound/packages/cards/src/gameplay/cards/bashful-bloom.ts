import type { CanonicalCardDefinition } from "../definition.ts";
import { sprite } from "../unleashed-helpers.ts";

/** Bashful Bloom */
export const card: CanonicalCardDefinition = {
  id: "unl-189-219",
  printings: ["unl-189-219", "unl-230-219", "unl-230-star-219"],
  behavior: {
    effects: [],
    activated: [
      {
        cost: { energy: 4, power: 0, domains: [] },
        exhaust: true,
        energyDiscount: { count: { kind: "unit", relation: "friendly", keyword: "temporary" } },
        effects: [sprite("base")],
      },
    ],
  },
};
