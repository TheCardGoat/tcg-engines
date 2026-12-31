import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Yasuo, Windrider */
export const card: CanonicalCardDefinition = {
  id: "ogn-205-298",
  printings: ["ogn-205-298", "ogn-205a-298", "sfd-235-221", "sfd-235-star-221"],
  behavior: {
    effects: [],
    keywords: { ganking: 1 },
    triggers: [{ event: "move", condition: "thirdMove", effects: [{ type: "points", amount: 1 }] }],
  },
};
