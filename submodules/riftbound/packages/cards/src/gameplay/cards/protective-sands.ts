import type { CanonicalCardDefinition } from "../definition.ts";

/** Protective Sands */
export const card: CanonicalCardDefinition = {
  id: "ven-162-166",
  printings: ["ven-162-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        byController: true,
        optional: true,
        condition: { controlledCount: { kind: "rune", minimum: 0, maximum: 4 } },
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
