import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/anzudak-in-trouble.generated.ts";

export const AnzudakInTrouble = defineCard(acPrintedCard, {
  keywords: ["observant"],
  abilities: [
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
