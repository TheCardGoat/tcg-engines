import type { CanonicalCardDefinition } from "../definition.ts";

/** Sun Disc */
export const card: CanonicalCardDefinition = {
  id: "ogn-021-298",
  printings: ["ogn-021-298"],
  behavior: {
    effects: [],
    activated: [{ exhaust: true, condition: "legion", effects: [{ type: "enterReady" }] }],
  },
};
