import type { CanonicalCardDefinition } from "../definition.ts";

/** Rebuttal */
export const card: CanonicalCardDefinition = {
  id: "ven-152-166",
  printings: ["ven-152-166"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "spell", maxEnergy: 4 }],
    effects: [
      {
        type: "payCost",
        cost: { energy: 0, power: 1, domains: [] },
        effects: [{ type: "takeSpellControl", to: { target: 0 }, remakeChoices: true }],
        otherwise: [{ type: "counter", to: { target: 0 } }],
      },
    ],
  },
};
