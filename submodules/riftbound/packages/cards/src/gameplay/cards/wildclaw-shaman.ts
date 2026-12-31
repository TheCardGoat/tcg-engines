import type { CanonicalCardDefinition } from "../definition.ts";

/** Wildclaw Shaman */
export const card: CanonicalCardDefinition = {
  id: "ogn-147-298",
  printings: ["ogn-147-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        cardCosts: [{ type: "spendBuff", amount: 1 }],
        effects: [
          { type: "buff", to: "self" },
          { type: "ready", to: "self" },
        ],
      },
    ],
  },
};
