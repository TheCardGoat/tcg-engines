import type { CanonicalCardDefinition } from "../definition.ts";

/** Graves, Blasting Through */
export const card: CanonicalCardDefinition = {
  id: "rad-085-167",
  printings: ["rad-085-167"],
  behavior: {
    effects: [],
    passive: "noCombatDamage",
    triggers: [
      {
        event: "attack",
        additionalEvents: ["defend"],
        effects: [
          {
            type: "damage",
            amount: { might: "self" },
            to: { all: { kind: "unit", relation: "enemy", here: true } },
          },
        ],
      },
    ],
  },
};
