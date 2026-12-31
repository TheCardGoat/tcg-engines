import type { CanonicalCardDefinition } from "../definition.ts";

/** Butcher of the Sands */
export const card: CanonicalCardDefinition = {
  id: "ven-141-166",
  printings: ["ven-141-166", "ven-190-166", "ven-190-star-166"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "reaction",
        cost: { energy: 0, power: 2, domains: [] },
        exhaust: true,
        effects: [{ type: "add", unitEnergy: 2 }],
      },
    ],
  },
};
