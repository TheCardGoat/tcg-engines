import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/enlightened-focus.generated.ts";
export const EnlightenedFocus = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
      attack: 1,
      defense: 0,
      duration: "endOfTurn",
    },
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        hasAttachedWeapon: true,
      },
      attack: 1,
      defense: 0,
      duration: "endOfTurn",
    },
  ],
});
