import type { CanonicalCardDefinition } from "../definition.ts";

/** Apprentice Mage */
export const card: CanonicalCardDefinition = {
  id: "ven-047-166",
  printings: ["ven-047-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cost: { energy: 2, power: 0, domains: [] },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredBonus: { might: 1 },
    triggers: [
      {
        event: "empower",
        effects: [
          {
            type: "inspectDeck",
            amount: 2,
            remainder: "prediction",
            orderRemainder: true,
            select: { optional: true, max: 2, destination: "recycle" },
          },
        ],
      },
    ],
  },
};
