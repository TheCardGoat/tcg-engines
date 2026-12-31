import type { CanonicalCardDefinition } from "../definition.ts";

/** Cloud Drake */
export const card: CanonicalCardDefinition = {
  id: "ven-048-166",
  printings: ["ven-048-166"],
  behavior: {
    effects: [],
    triggers: [{ event: "play", effects: [{ type: "draw", amount: 1 }] }],
  },
};
