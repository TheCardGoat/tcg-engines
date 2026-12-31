import type { CanonicalCardDefinition } from "../definition.ts";

/** Imposing Challenger */
export const card: CanonicalCardDefinition = {
  id: "unl-105-219",
  printings: ["unl-105-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        optional: true,
        targets: [{ kind: "unit", relation: "enemy", here: true, lessMightThanSource: true }],
        effects: [{ type: "move", to: { target: 0 }, choice: 0, restriction: "battlefield" }],
      },
    ],
  },
};
