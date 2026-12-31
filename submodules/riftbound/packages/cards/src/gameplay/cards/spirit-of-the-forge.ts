import type { CanonicalCardDefinition } from "../definition.ts";

/** Spirit of the Forge */
export const card: CanonicalCardDefinition = {
  id: "rad-066-167",
  printings: ["rad-066-167"],
  behavior: {
    effects: [],
    cardCosts: [
      { type: "return", amount: 1, kinds: ["gear"], optional: true, rememberEnergy: "forgeGear" },
    ],
    triggers: [
      {
        event: "play",
        condition: { paidCardEnergy: "forgeGear" },
        effects: [
          { type: "ready", to: "self" },
          { type: "modify", to: "self", amount: { paidCardEnergy: "forgeGear" } },
        ],
      },
    ],
  },
};
