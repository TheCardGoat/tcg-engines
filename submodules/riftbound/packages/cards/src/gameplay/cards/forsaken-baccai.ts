import type { CanonicalCardDefinition } from "../definition.ts";

/** Forsaken Baccai */
export const card: CanonicalCardDefinition = {
  id: "ven-005-166",
  printings: ["ven-005-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "begin",
        condition: "fewerRunesThanOpponent",
        effects: [{ type: "modify", to: "self", amount: 1 }],
      },
    ],
  },
};
