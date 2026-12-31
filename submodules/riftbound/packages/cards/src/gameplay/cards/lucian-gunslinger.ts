import type { CanonicalCardDefinition } from "../definition.ts";

/** Lucian, Gunslinger */
export const card: CanonicalCardDefinition = {
  id: "sfd-028-221",
  printings: ["sfd-028-221", "sfd-028a-221"],
  behavior: {
    effects: [],
    keywords: { assault: 1 },
    triggers: [
      {
        event: "attack",
        targets: [{ kind: "unit", relation: "enemy", here: true }],
        effects: [
          { type: "damage", to: { target: 0 }, amount: { keyword: "assault", of: "self" } },
        ],
      },
    ],
  },
};
