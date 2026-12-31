import type { CanonicalCardDefinition } from "../definition.ts";

/** Blast Corps Cadet */
export const card: CanonicalCardDefinition = {
  id: "sfd-013-221",
  printings: ["sfd-013-221"],
  behavior: {
    effects: [],
    additionalCost: { energy: 1, power: 1 },
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        targets: [{ kind: "unit", battlefield: true }],
        effects: [{ type: "damage", to: { target: 0 }, amount: 2 }],
      },
    ],
  },
};
