import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/banishing-arrow.generated.ts";

export const BanishingArrow = defineCard(acPrintedCard, {
  playCondition: {
    text: "This may only be played from hand.",
    condition: { type: "selfInZone", zone: "hand" },
  },
  effects: [
    {
      type: "putIntoOwnerResource",
      target: {
        type: "card",
        zones: ["oblivion"],
        controller: "friendly",
        cardTypes: ["clash"],
        chosen: true,
        defeatedInClashThisTurn: true,
      },
      engaged: true,
    },
    { type: "banish", target: { type: "source" } },
  ],
});
