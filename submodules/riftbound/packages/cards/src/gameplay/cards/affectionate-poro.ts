import type { CanonicalCardDefinition } from "../definition.ts";

/** Affectionate Poro */
export const card: CanonicalCardDefinition = {
  id: "ven-024-166",
  printings: ["ven-024-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "combatEnd",
        condition: "sourceUndamagedThisTurn",
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
