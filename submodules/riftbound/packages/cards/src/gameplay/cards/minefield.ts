import type { CanonicalCardDefinition } from "../definition.ts";

/** Minefield */
export const card: CanonicalCardDefinition = {
  id: "sfd-212-221",
  printings: ["sfd-212-221"],
  behavior: {
    effects: [],
    triggers: [{ event: "conquer", effects: [{ type: "burn", amount: 2 }] }],
  },
};
