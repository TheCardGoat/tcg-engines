import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/chaotic-unmaking.generated.ts";
export const ChaoticUnmaking = defineCard(acPrintedCard, {
  additionalDiscard: 1,
  abilities: [
    {
      kind: "triggered",
      text: "Whenever an opposing player draws a card, if the Portal is open, their Contender loses one health.",
      trigger: { event: "cardDrawn" },
      observer: { controller: "opponent" },
      condition: { type: "portal", open: true },
      recheckConditionOnResolution: true,
      effects: [{ type: "loseHealth", controller: "eventSource", amount: 1 }],
    },
  ],
});
