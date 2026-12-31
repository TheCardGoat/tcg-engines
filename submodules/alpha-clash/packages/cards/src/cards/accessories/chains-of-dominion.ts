import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/chains-of-dominion.generated.ts";

export const ChainsOfDominion = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  onlyEnterFromHand: true,
  abilities: [
    {
      kind: "activated",
      text: "Action: Banish this card to take another turn after this one.",
      oncePerTurn: true,
      phase: "primary",
      effects: [
        { type: "banish", target: { type: "source", zones: ["accessory"] }, bind: "chains" },
        {
          type: "conditional",
          condition: { type: "boundCardInZone", binding: "chains", zone: "banished" },
          then: [{ type: "extraTurn", controller: "friendly" }],
        },
      ],
    },
  ],
});
