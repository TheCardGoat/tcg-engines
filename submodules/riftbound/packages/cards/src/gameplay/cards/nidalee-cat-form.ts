import type { CanonicalCardDefinition } from "../definition.ts";

/** Nidalee, Cat Form */
export const card: CanonicalCardDefinition = {
  id: "unl-114-219",
  printings: ["unl-114-219"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    triggers: [{ event: "winCombat", effects: [{ type: "draw", amount: 1 }] }],
  },
};
