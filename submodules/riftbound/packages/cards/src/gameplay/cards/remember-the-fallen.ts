import type { CanonicalCardDefinition } from "../definition.ts";

/** Remember the Fallen */
export const card: CanonicalCardDefinition = {
  id: "rad-135-167",
  printings: ["rad-135-167"],
  behavior: {
    targets: [
      {
        oneOf: [
          { kind: "unit", zone: "trash" },
          { kind: "gear", zone: "trash" },
        ],
        zone: "trash",
        owner: "self",
        maxEnergy: 3,
        maxPower: 1,
        min: 0,
        max: 3,
      },
    ],
    effects: [{ type: "playCard", to: { target: 0 }, ignoreCost: "base" }],
  },
};
