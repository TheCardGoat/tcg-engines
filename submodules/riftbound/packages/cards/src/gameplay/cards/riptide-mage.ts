import type { CanonicalCardDefinition } from "../definition.ts";

/** Riptide Mage */
export const card: CanonicalCardDefinition = {
  id: "rad-058-167",
  printings: ["rad-058-167"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", relation: "enemy" }],
        effects: [{ type: "modify", amount: -3, to: { target: 0 } }],
      },
    ],
  },
};
