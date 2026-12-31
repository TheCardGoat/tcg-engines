import type { CanonicalCardDefinition } from "../definition.ts";

/** Sinister Poro */
export const card: CanonicalCardDefinition = {
  id: "unl-137-219",
  printings: ["unl-137-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "attack",
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        targets: [{ kind: "unit", relation: "enemy", here: true }],
        effects: [{ type: "moveToBase", to: { target: 0 } }],
      },
    ],
  },
};
