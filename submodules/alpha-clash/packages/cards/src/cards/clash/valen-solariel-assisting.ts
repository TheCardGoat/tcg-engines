import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-assisting.generated.ts";

export const ValenSolarielAssisting = defineCard(acPrintedCard, {
  keywords: ["siege"],
  keywordValues: { siege: 1 },
  abilities: [
    {
      kind: "triggered",
      text: "Conquer to ready at the end of each turn.",
      trigger: { event: "endOfTurn", eachPlayer: true },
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
      recheckConditionOnResolution: true,
      effects: [{ type: "ready", target: { type: "self" } }],
    },
  ],
});
