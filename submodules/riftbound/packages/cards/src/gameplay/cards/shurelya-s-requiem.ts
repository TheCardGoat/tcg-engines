import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, equipment } from "../spiritforged-helpers.ts";

/** Shurelya's Requiem */
export const card: CanonicalCardDefinition = {
  id: "sfd-192-221",
  printings: ["sfd-192-221"],
  behavior: {
    ...equipment(undefined),
    keywords: { unique: 1 },
    effects: [{ type: "ready", to: { all: friendly } }],
    attachment: { friendlyHereKeywords: { ganking: 1 } },
  },
};
