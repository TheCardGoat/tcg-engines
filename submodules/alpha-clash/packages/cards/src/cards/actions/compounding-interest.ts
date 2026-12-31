import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/compounding-interest.generated.ts";
export const CompoundingInterest = defineCard(acPrintedCard, {
  effects: [
    {
      type: "doubleCounters",
      target: {
        type: "card",
        zones: ["clash", "contender", "clashground", "accessory"],
        excludeSubtypes: ["relic"],
        chosen: true,
      },
    },
  ],
});
