import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/resiliency.generated.ts";

export const Resiliency = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  abilities: [
    {
      kind: "static",
      text: "If you control exactly one Clash card, it gets +1/+1.",
      condition: {
        type: "cardCount",
        target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
        comparison: { operator: "eq", value: 1 },
      },
      statMod: {
        target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
        attack: 1,
        defense: 1,
      },
    },
  ],
});
