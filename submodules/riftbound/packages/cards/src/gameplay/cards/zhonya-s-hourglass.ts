import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Zhonya's Hourglass */
export const card: CanonicalCardDefinition = {
  id: "ogn-077-298",
  printings: ["ogn-077-298"],
  behavior: {
    effects: [],
    keywords: { hidden: 1 },
    deathReplacement: { type: "sacrificeSelf" },
  },
};
