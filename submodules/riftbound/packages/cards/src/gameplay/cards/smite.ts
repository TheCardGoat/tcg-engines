import type { CanonicalCardDefinition } from "../definition.ts";

/** Smite */
export const card: CanonicalCardDefinition = {
  id: "unl-007-219",
  printings: ["unl-007-219"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit", battlefield: true }],
    effects: [
      { type: "damage", amount: 3, to: { target: 0 } },
      { type: "banishOnDeath", to: { target: 0 } },
    ],
  },
};
