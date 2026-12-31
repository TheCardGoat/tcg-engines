import type { CanonicalCardDefinition } from "../definition.ts";

/** Lonely Poro */
export const card: CanonicalCardDefinition = {
  id: "sfd-036-221",
  printings: ["sfd-036-221", "unl-221-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        deathknell: true,
        condition: "alone",
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
