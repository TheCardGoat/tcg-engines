import type { CanonicalCardDefinition } from "../definition.ts";

/** Ahri, Confident */
export const card: CanonicalCardDefinition = {
  id: "rad-038-167",
  printings: ["rad-038-167", "rad-sp1-005"],
  behavior: {
    effects: [],
    keywords: { disarm: 1 },
    triggers: [
      {
        event: "mightReduce",
        scope: "friendly",
        subject: { kind: "unit", relation: "enemy", here: true },
        effects: [{ type: "modify", amount: 1, to: "self" }],
      },
    ],
  },
};
