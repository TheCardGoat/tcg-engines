import type { CanonicalCardDefinition } from "../definition.ts";

/** Soraka, Wanderer */
export const card: CanonicalCardDefinition = {
  id: "sfd-173-221",
  printings: ["sfd-173-221", "sfd-239-221", "sfd-239-star-221"],
  behavior: {
    effects: [],
    keywords: { backline: 1 },
    deathReplacement: { type: "smallerHereRecall" },
  },
};
