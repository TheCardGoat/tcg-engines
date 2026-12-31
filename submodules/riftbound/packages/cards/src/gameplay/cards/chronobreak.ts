import type { CanonicalCardDefinition } from "../definition.ts";

/** Chronobreak */
export const card: CanonicalCardDefinition = {
  id: "rad-140-167",
  printings: ["rad-140-167"],
  behavior: {
    variablePowerCost: { target: 0 },
    targets: [{ kind: "unit", relation: "friendly", min: 0, max: "any" }],
    effects: [
      {
        type: "playCard",
        to: { target: 0 },
        banishFirst: true,
        controller: "owner",
        location: "originalOrBase",
        ignoreCost: "base",
      },
    ],
  },
};
