import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/lord-krung-warmonger.generated.ts";

export const LordKrungWarmonger = defineCard(acPrintedCard, {
  keywords: ["breakthrough"],
  selfCostReduction: {
    pips: { black: 1 },
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        zones: ["clashground"],
        controller: "friendly",
        cardTypes: ["clashground"],
        planets: ["Bardaga"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Give other friendly Discarded Clash cards +2/+0 this turn.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            affiliations: ["discarded"],
            excludeSelf: true,
          },
          attack: 2,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "static",
      text: "Non-Bardaga Clash cards lose their abilities while the Portal is open.",
      suppressOtherPlanets: "Bardaga",
    },
  ],
});
