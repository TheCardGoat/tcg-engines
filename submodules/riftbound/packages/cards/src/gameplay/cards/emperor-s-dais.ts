import type { CanonicalCardDefinition } from "../definition.ts";

/** Emperor's Dais */
export const card: CanonicalCardDefinition = {
  id: "sfd-207-221",
  printings: ["sfd-207-221"],
  // Vendetta errata makes both payments costs of the triggered ability.
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        cardCosts: [{ type: "return", amount: 1, kinds: ["unit"], here: true }],
        effects: [{ type: "token", cardId: "token:sand-soldier", amount: 1, location: "here" }],
      },
    ],
  },
};
