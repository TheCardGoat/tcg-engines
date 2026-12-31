import type { CanonicalCardDefinition } from "../definition.ts";

/** Stellacorn Herder */
export const card: CanonicalCardDefinition = {
  id: "sfd-048-221",
  printings: ["sfd-048-221"],
  behavior: {
    effects: [],
    triggers: [{ event: "move", effects: [{ type: "draw", amount: 1 }] }],
  },
};
