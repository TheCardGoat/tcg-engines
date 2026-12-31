import type { CanonicalCardDefinition } from "../definition.ts";

/** Crimson Pigeons */
export const card: CanonicalCardDefinition = {
  id: "unl-154-219",
  printings: ["unl-154-219"],
  behavior: {
    effects: [],
    conditionalMight: [{ condition: "attackingWithAnother", amount: 2 }],
  },
};
