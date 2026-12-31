import type { CanonicalCardDefinition } from "../definition.ts";

/** Meticulous Restorationist */
export const card: CanonicalCardDefinition = {
  id: "rad-120-167",
  printings: ["rad-120-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        activeZone: "trash",
        subject: { card: true, minEnergy: 7 },
        optional: true,
        effects: [
          {
            type: "playCard",
            to: { selfIn: "trash" },
            cost: { energy: 0, power: 1, domains: ["order"] },
          },
        ],
      },
    ],
  },
};
