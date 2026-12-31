import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/clairvoyance.generated.ts";

export const Clairvoyance = defineCard(acPrintedCard, {
  effects: [
    {
      type: "lookTopPick",
      amount: 5,
      optionalPick: false,
      remainderDestination: "top",
      target: { type: "card", zones: ["deck"], controller: "friendly" },
    },
  ],
});
