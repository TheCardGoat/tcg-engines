import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-writhe-within.generated.ts";

export const TheAbsenceWritheWithin = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "dealtClashDamageToContender" },
      text: "Challenge. Gain Daunting until the start of your next turn.",
      effects: [
        {
          type: "gainKeyword",
          target: { type: "source" },
          keyword: "daunting",
          duration: "startOfGrantedNextTurn",
        },
      ],
    },
  ],
});
