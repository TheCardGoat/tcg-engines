import type { CanonicalCardDefinition } from "../definition.ts";

/** Oasis Raider */
export const card: CanonicalCardDefinition = {
  id: "ven-006-166",
  printings: ["ven-006-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "begin",
        condition: "fewerRunesThanOpponent",
        effects: [
          { type: "modify", to: "self", amount: 2 },
          { type: "keyword", to: "self", keyword: "ganking", amount: 1 },
        ],
      },
    ],
  },
};
