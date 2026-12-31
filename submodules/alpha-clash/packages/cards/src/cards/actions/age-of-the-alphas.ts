import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/age-of-the-alphas.generated.ts";
export const AgeOfTheAlphas = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        excludeAffiliations: ["alpha"],
      },
      attack: -2,
      defense: -2,
      duration: "endOfTurn",
    },
  ],
});
