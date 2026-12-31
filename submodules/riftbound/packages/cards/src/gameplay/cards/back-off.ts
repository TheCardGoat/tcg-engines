import type { CanonicalCardDefinition } from "../definition.ts";

/** Back Off */
export const card: CanonicalCardDefinition = {
  id: "unl-042-219",
  printings: ["unl-042-219"],
  behavior: {
    timing: "action",
    keywords: { hidden: 1 },
    targets: [{ kind: "unit" }],
    effects: [{ type: "stun", to: { target: 0 } }],
    handPlayEffects: [{ type: "draw", amount: 1 }],
  },
};
