import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Janna, Savior */
export const card: CanonicalCardDefinition = {
  id: "sfd-053-221",
  printings: ["sfd-053-221"],
  behavior: {
    effects: [],
    timing: "reaction",
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", relation: "enemy", here: true, min: 0, max: 1 }],
        effects: [
          { type: "heal", to: { all: { ...friendly, here: true } } },
          { type: "moveToBase", to: { target: 0 } },
        ],
      },
    ],
  },
};
