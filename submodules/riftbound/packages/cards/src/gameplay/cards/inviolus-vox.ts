import type { CanonicalCardDefinition } from "../definition.ts";

/** Inviolus Vox */
export const card: CanonicalCardDefinition = {
  id: "unl-027-219",
  printings: ["unl-027-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "modify", amount: 8, to: { target: 0 } }],
      },
    ],
  },
};
