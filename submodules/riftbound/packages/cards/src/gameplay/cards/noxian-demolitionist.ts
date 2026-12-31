import type { CanonicalCardDefinition } from "../definition.ts";

/** Noxian Demolitionist */
export const card: CanonicalCardDefinition = {
  id: "ven-080-166",
  printings: ["ven-080-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        optional: true,
        targets: [{ kind: "gear", maxEnergy: { sourceMight: true } }],
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};
