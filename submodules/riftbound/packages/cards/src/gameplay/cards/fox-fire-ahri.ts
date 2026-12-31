import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, spell, keywords } from "../behaviors-helpers.ts";

/** Fox-Fire, Ahri */
export const card: CanonicalCardDefinition = {
  id: "ogn-256-298",
  printings: ["ogn-256-298"],
  behavior: {
    ...spell([{ type: "kill", to: target }], [{ ...battlefield, min: 0, max: "any" }], "action"),
    keywords: { hidden: 1 },
    targetGroups: [{ targets: [0], sameLocation: true, maxTotalMight: 4 }],
  },
};
