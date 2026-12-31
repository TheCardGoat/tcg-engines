import type { CanonicalCardDefinition } from "../definition.ts";

/** Abandon */
export const card: CanonicalCardDefinition = {
  id: "unl-131-219",
  printings: ["unl-131-219"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "spell" }],
    effects: [{ type: "counter", to: { target: 0 }, destination: "hand" }, { type: "predict" }],
  },
};
