import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../behaviors-helpers.ts";

/** The Boss */
export const card: CanonicalCardDefinition = {
  id: "ogn-269-298",
  printings: ["ogn-269-298", "ogn-310-298", "ogn-310-star-298"],
  behavior: {
    effects: [],
    deathReplacement: { type: "buffRecall", cost: { energy: 0, power: 1, domains: [] } },
    triggers: [{ event: "conquer", scope: "friendly", effects: [{ type: "ready", to: "self" }] }],
  },
};
