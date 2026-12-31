import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/witnessing-defeat.generated.ts";

export const WitnessingDefeat = defineCard(acPrintedCard, {
  effects: [
    {
      type: "removeCounters",
      amount: 1,
      target: {
        type: "card",
        chosen: true,
        controller: "friendly",
        zones: ["clash", "accessory", "clashground", "contender"],
      },
      then: [{ type: "accumulate" }],
    },
  ],
});
