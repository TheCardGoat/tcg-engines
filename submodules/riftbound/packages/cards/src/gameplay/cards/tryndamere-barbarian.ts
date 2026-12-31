import type { CanonicalCardDefinition } from "../definition.ts";

/** Tryndamere, Barbarian */
export const card: CanonicalCardDefinition = {
  id: "ogn-034-298",
  printings: ["ogn-034-298"],
  behavior: {
    effects: [],
    triggers: [
      { event: "conquer", condition: "attackExcessFive", effects: [{ type: "points", amount: 1 }] },
    ],
  },
};
