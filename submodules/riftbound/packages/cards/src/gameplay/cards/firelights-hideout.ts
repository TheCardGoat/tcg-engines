import type { CanonicalCardDefinition } from "../definition.ts";

/** Firelights' Hideout */
export const card: CanonicalCardDefinition = {
  id: "rad-162-167",
  printings: ["rad-162-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        effects: [{ type: "nextUnit", energyDiscount: 0, powerDiscount: 0, accelerate: true }],
      },
    ],
  },
};
