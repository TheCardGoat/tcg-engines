import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Treasure Hoard */
export const card: CanonicalCardDefinition = {
  id: "sfd-220-221",
  printings: ["sfd-220-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [gold()],
      },
    ],
  },
};
