import type { CanonicalCardDefinition } from "../definition.ts";

/** Jarvan IV, Royal Heir */
export const card: CanonicalCardDefinition = {
  id: "rad-133-167",
  printings: ["rad-133-167", "rad-133a-167"],
  behavior: {
    effects: [],
    keywords: { assault: 1, tank: 1 },
    triggers: [
      {
        event: "attack",
        optional: true,
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "moveToLocation", to: { target: 0 }, of: "self", battlefieldOnly: true }],
      },
    ],
  },
};
