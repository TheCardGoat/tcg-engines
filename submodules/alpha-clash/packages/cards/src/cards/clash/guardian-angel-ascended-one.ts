import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/guardian-angel-ascended-one.generated.ts";

export const GuardianAngelAscendedOne = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["harbinger"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Conquer on entry to draw.",
      trigger: { event: "enterPlay" },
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
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "static",
      text: "Conquer gives +1/+1.",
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
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
  ],
});
