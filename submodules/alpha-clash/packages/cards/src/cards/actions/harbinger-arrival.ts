import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/harbinger-arrival.generated.ts";

export const HarbingerArrival = defineCard(acPrintedCard, {
  effects: [
    { type: "loseHealth", controller: "friendly", amount: 3 },
    { type: "ready", target: { type: "contender", controller: "friendly" } },
  ],
});
