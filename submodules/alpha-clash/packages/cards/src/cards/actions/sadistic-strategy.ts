import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/sadistic-strategy.generated.ts";

export const SadisticStrategy = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is blue.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["contender"],
        cardTypes: ["contender"],
        colors: ["blue"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "putIntoOwnerResource",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "any",
        attackingOrObstructing: true,
        canEnterOwnerResource: true,
        chosen: true,
      },
      engaged: true,
    },
  ],
});
