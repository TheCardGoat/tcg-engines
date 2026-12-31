import type { CanonicalCardDefinition } from "../definition.ts";

/** Frostcoat Cub */
export const card: CanonicalCardDefinition = {
  id: "sfd-067-221",
  printings: ["sfd-067-221"],
  behavior: {
    effects: [],
    additionalCost: { power: 1 },
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        targets: [{ kind: "unit" }],
        effects: [{ type: "modify", to: { target: 0 }, amount: -2 }],
      },
    ],
  },
};
