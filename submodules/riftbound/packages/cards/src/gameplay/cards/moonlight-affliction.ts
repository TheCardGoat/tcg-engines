import type { CanonicalCardDefinition } from "../definition.ts";

/** Moonlight Affliction */
export const card: CanonicalCardDefinition = {
  id: "unl-066-219",
  printings: ["unl-066-219"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit" }],
    effects: [{ type: "modify", amount: -10, to: { target: 0 } }],
  },
};
