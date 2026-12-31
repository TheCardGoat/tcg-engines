import type { CanonicalCardDefinition } from "../definition.ts";

/** Dragonsoul Sage */
export const card: CanonicalCardDefinition = {
  id: "unl-093-219",
  printings: ["unl-093-219"],
  behavior: {
    effects: [],
    activated: [{ timing: "reaction", exhaust: true, effects: [{ type: "add", energy: 1 }] }],
  },
};
