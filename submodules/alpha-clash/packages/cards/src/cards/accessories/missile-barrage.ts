import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/missile-barrage.generated.ts";

export const MissileBarrage = defineCard(acPrintedCard, {
  selfCostReduction: {
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
      },
      comparison: { operator: "gte", value: 2 },
    },
    pips: { black: 2 },
  },
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
      attack: -2,
      defense: -2,
      duration: "endOfTurn",
    },
  ],
});
