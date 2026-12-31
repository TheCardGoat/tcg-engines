import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/nothingness-manifesting.generated.ts";

export const NothingnessManifesting = defineCard(acPrintedCard, {
  manifestCost: { kind: "health", amount: 2 },
  effects: [
    {
      type: "defeat",
      target: {
        type: "card",
        zones: ["clash"],
        controller: "friendly",
        cardTypes: ["clash"],
        chosen: true,
      },
    },
  ],
});
