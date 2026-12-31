import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/guardian-angel-divine-intercessor.generated.ts";

export const GuardianAngelDivineIntercessor = defineCard(acPrintedCard, {
  keywords: ["flight", "siege"],
  keywordValues: { siege: 1 },
  counterTags: ["counter-attack"],
  selfCostReduction: {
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
    pips: { white: 2 },
  },
});
