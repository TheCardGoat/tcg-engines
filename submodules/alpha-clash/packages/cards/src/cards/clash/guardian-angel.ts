import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/guardian-angel.generated.ts";

export const GuardianAngel = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Conquer grants Siege 1.",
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
      grantKeyword: { target: { type: "self" }, keyword: "siege", value: 1 },
    },
  ],
});
