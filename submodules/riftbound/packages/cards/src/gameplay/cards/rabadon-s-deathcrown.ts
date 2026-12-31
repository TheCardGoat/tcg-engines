import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Rabadon's Deathcrown */
export const card: CanonicalCardDefinition = {
  id: "sfd-191-221",
  printings: ["sfd-191-221"],
  behavior: {
    ...equipment(undefined),
    keywords: { unique: 1 },
    attachment: { bonusDamage: 3 },
  },
};
