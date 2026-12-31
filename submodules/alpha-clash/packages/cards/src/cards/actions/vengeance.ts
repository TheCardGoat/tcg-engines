import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/vengeance.generated.ts";
const target = {
  type: "card",
  cardTypes: ["contender", "clash"],
  zones: ["contender", "clash"],
  attacking: true,
  chosen: true,
} as const;
export const Vengeance = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is a green Rogue.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        colors: ["green"],
        affiliations: ["rogue"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    { type: "modifyStats", target, attack: 2, defense: 1, duration: "endOfTurn" },
    {
      type: "watchDamageToContender",
      target,
      duration: "endOfTurn",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
