import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/aerial-ambush.generated.ts";
export const AerialAmbush = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        affiliations: ["alpha"],
        chosen: true,
      },
      attack: 1,
      defense: 0,
      duration: "endOfTurn",
    },
    {
      type: "gainKeyword",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        affiliations: ["alpha"],
        chosen: true,
      },
      keyword: "flight",
      duration: "endOfTurn",
    },
  ],
});
