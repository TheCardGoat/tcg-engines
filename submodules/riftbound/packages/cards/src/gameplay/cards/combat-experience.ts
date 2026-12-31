import type { CanonicalCardDefinition } from "../definition.ts";

/** Combat Experience */
export const card: CanonicalCardDefinition = {
  id: "unl-031-219",
  printings: ["unl-031-219"],
  behavior: {
    timing: "reaction",
    keywords: { level: 1 },
    targets: [{ kind: "unit" }],
    effects: [
      {
        type: "if",
        condition: { minimumXp: 6 },
        effects: [{ type: "modify", to: { target: 0 }, amount: 3 }],
        otherwise: [{ type: "modify", to: { target: 0 }, amount: 1 }],
      },
    ],
  },
};
