import type { CanonicalCardDefinition } from "../definition.ts";

/** Tactical Retreat */
export const card: CanonicalCardDefinition = {
  id: "unl-175-219",
  printings: ["unl-175-219"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit", relation: "friendly" }],
    effects: [{ type: "recallOnDeath", to: { target: 0 } }],
  },
};
