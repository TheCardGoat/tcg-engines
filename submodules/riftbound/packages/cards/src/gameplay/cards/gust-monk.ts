import type { CanonicalCardDefinition } from "../definition.ts";

/** Gust Monk */
export const card: CanonicalCardDefinition = {
  id: "ven-101-166",
  printings: ["ven-101-166"],
  behavior: {
    effects: [],
    additionalCost: { energy: 1 },
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        cardCosts: [{ type: "banish", amount: 1, from: "trash", trashOwner: "any" }],
        targets: [{ kind: "unit" }],
        effects: [{ type: "keyword", to: { target: 0 }, keyword: "assault", amount: 2 }],
      },
    ],
  },
};
