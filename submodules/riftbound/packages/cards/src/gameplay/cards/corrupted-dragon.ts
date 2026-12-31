import type { CanonicalCardDefinition } from "../definition.ts";

/** Corrupted Dragon */
export const card: CanonicalCardDefinition = {
  id: "ven-091-166",
  printings: ["ven-091-166"],
  behavior: {
    effects: [],
    entersReadyIf: { not: "yourNearVictory" },
    triggers: [
      {
        event: "attack",
        optional: true,
        targets: [{ kind: "unit", relation: "enemy", here: true, maxMight: 5, min: 0, max: "any" }],
        effects: [{ type: "moveToBase", to: { target: 0 } }],
      },
    ],
  },
};
