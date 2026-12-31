import type { CanonicalCardDefinition } from "../definition.ts";

/** Energy Conduit */
export const card: CanonicalCardDefinition = {
  id: "ogn-098-298",
  printings: ["ogn-098-298"],
  behavior: {
    effects: [],
    activated: [{ exhaust: true, timing: "reaction", effects: [{ type: "add", energy: 1 }] }],
  },
};
