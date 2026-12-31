import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Arcane Shift */
export const card: CanonicalCardDefinition = {
  id: "sfd-200-221",
  printings: ["sfd-200-221"],
  behavior: {
    timing: "action",
    targets: [friendly, { kind: "unit", relation: "enemy", battlefield: true }],
    effects: [
      {
        type: "playCard",
        to: { target: 0 },
        ignoreCost: "base",
        banishFirst: true,
        controller: "owner",
      },
      { type: "damage", to: { target: 1 }, amount: 3 },
      { type: "banish", to: "spell" },
    ],
  },
};
