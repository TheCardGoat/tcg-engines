import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/vigilant-defense.generated.ts";

export const VigilantDefense = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
      defense: {
        type: "count",
        target: {
          type: "playerCards",
          player: { type: "player", controller: "opponent", chosen: true },
          selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
        },
      },
      duration: "endOfTurn",
    },
  ],
});
