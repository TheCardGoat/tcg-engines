import type { CanonicalCardDefinition } from "../definition.ts";

/** Eclipse */
export const card: CanonicalCardDefinition = {
  id: "unl-063-219",
  printings: ["unl-063-219"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit" }],
    effects: [{ type: "modify", amount: -4, to: { target: 0 } }, { type: "predict" }],
  },
};
