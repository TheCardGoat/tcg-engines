import type { CanonicalCardDefinition } from "../definition.ts";

/** Zaun Punk */
export const card: CanonicalCardDefinition = {
  id: "sfd-160-221",
  printings: ["sfd-160-221"],
  behavior: {
    effects: [],
    cardCosts: [{ type: "kill", amount: 1, kinds: ["gear"], optional: true }],
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        targets: [{ kind: "gear" }],
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};
