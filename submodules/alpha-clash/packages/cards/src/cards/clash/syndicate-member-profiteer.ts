import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/syndicate-member-profiteer.generated.ts";

export const SyndicateMemberProfiteer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      optional: true,
      text: "Enter: Reveal the top five. You may take one non-Unrivaled Relic and put the rest on the bottom.",
      effects: [
        {
          type: "lookTopPick",
          amount: 5,
          revealWindow: true,
          optionalPick: true,
          remainderDestination: "bottom",
          target: {
            type: "card",
            zones: ["deck"],
            cardTypes: ["accessory"],
            subtypes: ["relic"],
            controller: "friendly",
            excludeKeywords: ["unrivaled"],
          },
        },
      ],
    },
  ],
});
