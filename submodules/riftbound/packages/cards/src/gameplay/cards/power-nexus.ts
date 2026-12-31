import type { CanonicalCardDefinition } from "../definition.ts";

/** Power Nexus */
export const card: CanonicalCardDefinition = {
  id: "sfd-214-221",
  printings: ["sfd-214-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "hold",
        optional: true,
        cost: { energy: 0, power: 4, domains: [] },
        effects: [{ type: "points", amount: 1 }],
      },
    ],
  },
};
