import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avenging-guy-preparing-for-combat.generated.ts";

export const AvengingGuyPreparingForCombat = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Look at five, optionally take and reveal a low-cost non-Clash, then order the rest on the bottom.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "lookTopPick",
          amount: 5,
          optionalPick: true,
          revealPick: true,
          target: {
            type: "card",
            controller: "friendly",
            zones: ["deck"],
            cardTypes: ["action", "accessory", "clashground"],
            costAtMost: 2,
          },
          remainderDestination: "bottom",
        },
      ],
    },
  ],
});
