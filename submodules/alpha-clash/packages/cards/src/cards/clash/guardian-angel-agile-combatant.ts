import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/guardian-angel-agile-combatant.generated.ts";

export const GuardianAngelAgileCombatant = defineCard(acPrintedCard, {
  keywords: ["flight", "siege"],
  keywordValues: { siege: 4 },
  abilities: [
    {
      kind: "triggered",
      text: "Conquer on attack to engage an opposing Clash card.",
      trigger: { event: "attackDeclared" },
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
      effects: [
        {
          type: "engage",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "triggered",
      text: "Challenge returns a Clashground of cost three or less to play.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        {
          type: "tutor",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clashground"],
            zones: ["oblivion"],
            costAtMost: 3,
            chosen: true,
          },
          controller: "friendly",
          destination: "clashground",
        },
      ],
    },
  ],
});
