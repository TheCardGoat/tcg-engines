import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-turmoil-tyrant.generated.ts";

export const WarTurmoilTyrant = defineCard(acPrintedCard, {
  keywords: ["observant"],
  abilities: [
    {
      kind: "triggered",
      text: "Enter. Your Clash tokens get +0/+1 until end of turn.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "friendly",
            cardTypes: ["clash"],
            tokenOnly: true,
          },
          attack: 0,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
