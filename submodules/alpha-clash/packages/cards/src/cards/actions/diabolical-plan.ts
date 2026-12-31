import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/diabolical-plan.generated.ts";
export const DiabolicalPlan = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["contender", "clash"],
        zones: ["contender", "clash"],
        nameIncludes: "Magnate",
        chosen: true,
      },
      attack: 2,
      defense: 0,
      duration: "endOfTurn",
    },
    {
      type: "watchClashDamageToContender",
      target: {
        type: "card",
        cardTypes: ["contender", "clash"],
        zones: ["contender", "clash"],
        nameIncludes: "Magnate",
        chosen: true,
      },
      duration: "endOfTurn",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
