import type { CanonicalCardDefinition } from "../definition.ts";

/** The Grand Plaza */
export const card: CanonicalCardDefinition = {
  id: "ogn-293-298",
  printings: ["ogn-293-298"],
  behavior: {
    effects: [],
    triggers: [{ event: "hold", condition: "sevenUnitsHere", effects: [{ type: "win" }] }],
  },
};
