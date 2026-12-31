import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/accumulating-might.generated.ts";

export const AccumulatingMight = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "any",
        chosen: true,
      },
      attack: { type: "drawnAtPlay" },
      defense: { type: "drawnAtPlay" },
      duration: "endOfTurn",
    },
  ],
});
