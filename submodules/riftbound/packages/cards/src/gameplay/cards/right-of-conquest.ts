import type { CanonicalCardDefinition } from "../definition.ts";

/** Right of Conquest */
export const card: CanonicalCardDefinition = {
  id: "unl-015-219",
  printings: ["unl-015-219"],
  behavior: {
    effects: [
      { type: "draw", amount: 1 },
      { type: "draw", amount: { controlledBattlefields: {} } },
    ],
  },
};
