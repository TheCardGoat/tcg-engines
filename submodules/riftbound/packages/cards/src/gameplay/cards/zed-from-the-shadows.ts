import type { CanonicalCardDefinition } from "../definition.ts";

/** Zed, From the Shadows */
export const card: CanonicalCardDefinition = {
  id: "ven-023-166",
  printings: ["ven-023-166", "ven-023a-166", "ven-169-166"],
  behavior: {
    effects: [],
    cardCosts: [{ type: "discard", amount: 1, optional: true }],
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        effects: [{ type: "token", cardId: "token:shadow-clone", amount: 1, location: "base" }],
      },
    ],
  },
};
