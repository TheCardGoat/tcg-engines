import type { CanonicalCardDefinition } from "../definition.ts";

/** Bottled Constellation */
export const card: CanonicalCardDefinition = {
  id: "ven-067-166",
  printings: ["ven-067-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "main",
        optional: true,
        cardCosts: [{ type: "kill", amount: 3, other: true, kinds: ["unit", "gear"] }],
        effects: [{ type: "points", amount: 1 }],
      },
    ],
  },
};
