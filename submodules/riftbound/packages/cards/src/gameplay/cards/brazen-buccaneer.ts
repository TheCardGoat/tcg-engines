import type { CanonicalCardDefinition } from "../definition.ts";

/** Brazen Buccaneer */
export const card: CanonicalCardDefinition = {
  id: "ogn-002-298",
  printings: ["ogn-002-298"],
  behavior: {
    effects: [],
    cardCosts: [{ type: "discard", amount: 1, optional: true, discount: { energy: 2 } }],
  },
};
