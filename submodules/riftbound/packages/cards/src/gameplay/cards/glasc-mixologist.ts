import type { CanonicalCardDefinition } from "../definition.ts";

/** Glasc Mixologist */
export const card: CanonicalCardDefinition = {
  id: "sfd-165-221",
  printings: ["sfd-165-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        deathknell: true,
        optional: true,
        targets: [{ kind: "unit", zone: "trash", owner: "self", maxEnergy: 3, maxPower: 1 }],
        effects: [{ type: "playCard", to: { target: 0 }, ignoreCost: "base" }],
      },
    ],
  },
};
