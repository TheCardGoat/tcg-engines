import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Desert's Call */
export const card: CanonicalCardDefinition = {
  id: "sfd-031-221",
  printings: ["sfd-031-221"],
  behavior: {
    repeat: repeat(2),
    effects: [{ type: "token", cardId: "token:sand-soldier", amount: 1, location: "choose" }],
  },
};
