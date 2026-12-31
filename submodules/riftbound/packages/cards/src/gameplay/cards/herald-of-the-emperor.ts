import type { CanonicalCardDefinition } from "../definition.ts";

/** Herald of the Emperor */
export const card: CanonicalCardDefinition = {
  id: "rad-118-167",
  printings: ["rad-118-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "setBaseMight", to: { target: 0 }, amount: 5 }],
      },
    ],
  },
};
