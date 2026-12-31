import type { CanonicalCardDefinition } from "../definition.ts";

/** Sudden Storm */
export const card: CanonicalCardDefinition = {
  id: "sfd-017-221",
  printings: ["sfd-017-221"],
  behavior: {
    timing: "action",
    keywords: { hidden: 1 },
    targets: [{ kind: "unit", battlefield: true }],
    effects: [
      {
        type: "ifCard",
        to: { target: 0 },
        condition: "attacking",
        effects: [{ type: "damage", to: { target: 0 }, amount: 4 }],
        otherwise: [{ type: "damage", to: { target: 0 }, amount: 2 }],
      },
    ],
  },
};
