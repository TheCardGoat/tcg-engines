import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Sacred Shears */
export const card: CanonicalCardDefinition = {
  id: "sfd-172-221",
  printings: ["sfd-172-221"],
  behavior: {
    ...equipment("order"),
    attachment: {
      triggers: [{ event: "death", deathknell: true, effects: [{ type: "draw", amount: 1 }] }],
    },
  },
};
