import type { CanonicalCardDefinition } from "../definition.ts";

/** Ezreal, Prodigy */
export const card: CanonicalCardDefinition = {
  id: "sfd-149-221",
  printings: ["sfd-149-221", "sfd-149a-221", "ven-sp5-006"],
  behavior: {
    effects: [],
    passive: "optionalCostDiscount",
    triggers: [
      {
        event: "play",
        effects: [
          { type: "discard", amount: 1 },
          { type: "draw", amount: 2 },
        ],
      },
    ],
  },
};
