import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/krung-s-plan.generated.ts";

export const KrungSPlan = defineCard(acPrintedCard, {
  effects: [],
  counterEffects: {
    "counter-play": [{ type: "allowAmbushFromHand" }],
    "counter-attack": [
      {
        type: "gainKeyword",
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["discarded"],
          enteredPlayThisTurn: true,
          chosen: true,
        },
        keyword: "necrotic",
        duration: "endOfClash",
      },
    ],
  },
});
