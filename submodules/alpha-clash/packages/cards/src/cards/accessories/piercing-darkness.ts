import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/piercing-darkness.generated.ts";
export const PiercingDarkness = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
      attack: -3,
      defense: 0,
      duration: "endOfTurn",
    },
  ],
});
