import type { CanonicalCardDefinition } from "../definition.ts";

/** Masa, Crashing Thunder */
export const card: CanonicalCardDefinition = {
  id: "ven-120-166",
  printings: ["ven-120-166"],
  behavior: {
    effects: [],
    additionalCost: { power: 1 },
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        targets: [{ kind: "unit", relation: "enemy", battlefield: true }],
        effects: [{ type: "stun", to: { target: 0 } }],
      },
    ],
  },
};
