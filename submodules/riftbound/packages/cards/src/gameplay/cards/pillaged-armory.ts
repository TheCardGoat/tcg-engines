import type { CanonicalCardDefinition } from "../definition.ts";

/** Pillaged Armory */
export const card: CanonicalCardDefinition = {
  id: "rad-073-167",
  printings: ["rad-073-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "buff", to: { target: 0 } }],
      },
      {
        event: "conquer",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "buff", to: { target: 0 } }],
      },
    ],
  },
};
