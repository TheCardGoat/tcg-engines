import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/improvising.generated.ts";
const target = {
  type: "card",
  controller: "friendly",
  zones: ["clash", "contender", "accessory", "clashground"],
  chosen: true,
} as const;
export const Improvising = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["alpha"] }],
  manifestCost: {
    kind: "engage",
    amount: 1,
    target: {
      type: "card",
      zones: ["clash", "accessory"],
      controller: "friendly",
      cardTypes: ["accessory"],
      subtypes: ["contender-weapon"],
      status: "ready",
      attached: true,
    },
  },
  effects: [
    {
      type: "conditional",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clashground"],
          controller: "friendly",
          cardTypes: ["clashground"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      then: [
        { type: "modifyStats", target, attack: 1, defense: 3, duration: "endOfClash" },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
      otherwise: [{ type: "modifyStats", target, attack: 1, defense: 1, duration: "endOfTurn" }],
    },
    { type: "useDefenseForClashDamage", target },
  ],
});
