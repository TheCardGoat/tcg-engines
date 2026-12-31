import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Honest Broker */
export const card: CanonicalCardDefinition = {
  id: "sfd-155-221",
  printings: ["sfd-155-221"],
  behavior: {
    effects: [],
    triggers: [{ event: "death", deathknell: true, effects: [gold()] }],
  },
};
