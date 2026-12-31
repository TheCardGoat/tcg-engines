import type { CanonicalCardDefinition } from "../definition.ts";

/** Repulse */
export const card: CanonicalCardDefinition = {
  id: "unl-106-219",
  printings: ["unl-106-219"],
  behavior: {
    timing: "reaction",
    targets: [
      { kind: "unit", relation: "friendly", battlefield: true },
      {
        kind: "chain",
        relation: "enemy",
        chooses: { kind: "unit", relation: "friendly" },
        choosesCount: 1,
        choosesTarget: 0,
      },
    ],
    effects: [{ type: "counter", to: { target: 1 } }],
  },
};
