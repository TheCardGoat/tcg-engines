import type { CanonicalCardDefinition } from "../definition.ts";

/** Lotus Trap */
export const card: CanonicalCardDefinition = {
  id: "unl-013-219",
  printings: ["unl-013-219"],
  behavior: {
    timing: "reaction",
    keywords: { hidden: 1 },
    targets: [{ kind: "unit" }],
    effects: [{ type: "doubleDamageTaken", to: { target: 0 } }],
  },
};
