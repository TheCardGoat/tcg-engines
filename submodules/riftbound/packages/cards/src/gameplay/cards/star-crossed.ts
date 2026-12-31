import type { CanonicalCardDefinition } from "../definition.ts";

/** Star-Crossed */
export const card: CanonicalCardDefinition = {
  id: "unl-128-219",
  printings: ["unl-128-219"],
  behavior: {
    timing: "reaction",
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "enemy" },
    ],
    effects: [{ type: "return", to: { targets: [0, 1] } }],
  },
};
