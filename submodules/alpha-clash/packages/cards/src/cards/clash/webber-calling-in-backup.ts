import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/webber-calling-in-backup.generated.ts";

export const WebberCallingInBackup = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "defeated" },
      optional: true,
      text: "May reveal three, take a qualifying Alpha Hunter and order the others on the bottom.",
      effects: [
        {
          type: "lookTopPick",
          amount: 3,
          optionalPick: false,
          revealWindow: true,
          remainderDestination: "bottom",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["deck"],
            cardTypes: ["clash"],
            affiliations: ["alpha-hunter"],
            costAtLeast: 3,
          },
        },
      ],
    },
  ],
});
