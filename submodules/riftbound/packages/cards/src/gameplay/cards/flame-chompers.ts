import type { CanonicalCardDefinition } from "../definition.ts";

/** Flame Chompers */
export const card: CanonicalCardDefinition = {
  id: "ogn-006-298",
  printings: ["ogn-006-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "discard",
        optional: true,
        cost: { energy: 0, power: 1, domains: ["fury"] },
        effects: [{ type: "playCard", to: { selfIn: "trash" }, ignoreCost: "base" }],
      },
    ],
  },
};
