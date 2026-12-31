import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/rotten-repercussions.generated.ts";

export const RottenRepercussions = defineCard(acPrintedCard, {
  effects: [
    {
      type: "selectEnterEffects",
      target: { type: "player", controller: "any", chosen: true },
    },
  ],
});
