import type { CanonicalCardDefinition } from "../definition.ts";

/** Jarvan IV, Martial Paragon */
export const card: CanonicalCardDefinition = {
  id: "rad-091-167",
  printings: ["rad-091-167", "rad-091a-167"],
  behavior: {
    effects: [],
    grantGearAction: { keyword: "deploy" },
    triggers: [
      {
        event: "conquer",
        condition: { controlledCount: { kind: "gear", keyword: "deploy", here: true, minimum: 1 } },
        effects: [{ type: "channel", amount: 1, exhausted: true }],
      },
    ],
  },
};
