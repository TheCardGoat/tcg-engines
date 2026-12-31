import type { CanonicalCardDefinition } from "../definition.ts";

/** Trifarian Gloryseeker */
export const card: CanonicalCardDefinition = {
  id: "ogn-217-298",
  printings: ["ogn-217-298"],
  behavior: {
    effects: [],
    triggers: [{ event: "play", condition: "legion", effects: [{ type: "buff", to: "self" }] }],
  },
};
