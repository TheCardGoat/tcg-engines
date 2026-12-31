import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/central-park.generated.ts";
export const CentralPark = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever a card is put into a player's Oblivion from outside play, that player's Contender loses one health.",
      trigger: { event: "putIntoOblivion", fromOutsidePlay: true },
      observer: { controller: "any" },
      effects: [{ type: "loseHealth", controller: "eventSource", amount: 1 }],
    },
  ],
});
