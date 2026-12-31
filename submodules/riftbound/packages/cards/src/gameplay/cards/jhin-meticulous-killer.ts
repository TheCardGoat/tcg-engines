import type { CanonicalCardDefinition } from "../definition.ts";

/** Jhin, Meticulous Killer */
export const card: CanonicalCardDefinition = {
  id: "unl-089-219",
  printings: ["unl-089-219", "unl-089a-219"],
  behavior: {
    effects: [],
    keywords: { vision: 1 },
    alternateCost: {
      condition: { minimumSpellEnergySpent: 4 },
      cost: { energy: 0, power: 1, domains: ["mind"] },
    },
  },
};
