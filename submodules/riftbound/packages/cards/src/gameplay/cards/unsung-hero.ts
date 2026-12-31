import type { CanonicalCardDefinition } from "../definition.ts";

/** Unsung Hero */
export const card: CanonicalCardDefinition = {
  id: "sfd-167-221",
  printings: ["sfd-167-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        deathknell: true,
        subject: { minMight: 5 },
        effects: [{ type: "draw", amount: 2 }],
      },
    ],
  },
};
