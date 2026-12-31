import type { CanonicalCardDefinition } from "../definition.ts";

/** Mischievous Marai */
export const card: CanonicalCardDefinition = {
  id: "unl-003-219",
  printings: ["unl-003-219"],
  behavior: {
    effects: [],
    keywords: { hidden: 1 },
    triggers: [
      {
        event: "play",
        condition: "sourceAtBattlefield",
        targets: [{ kind: "unit", relation: "enemy", here: true }],
        effects: [{ type: "damage", amount: 2, to: { target: 0 } }],
      },
    ],
  },
};
