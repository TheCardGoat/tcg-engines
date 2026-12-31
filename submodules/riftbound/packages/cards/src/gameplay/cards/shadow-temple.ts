import type { CanonicalCardDefinition } from "../definition.ts";

/** Shadow Temple */
export const card: CanonicalCardDefinition = {
  id: "ven-165-166",
  printings: ["ven-165-166"],
  behavior: {
    effects: [],
    triggers: [{ event: "hold", effects: [{ type: "burn", amount: 3 }] }],
  },
};
