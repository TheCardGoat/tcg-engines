import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avarice-progenitor-of-greed.generated.ts";

import { ourAccessories, enemyAccessories } from "../../authoring/nexus.ts";
export const AvariceProgenitorOfGreed = defineCard(acPrintedCard, {
  playCondition: {
    text: "Control more Accessories than an opponent.",
    condition: {
      type: "compareCounts",
      left: ourAccessories,
      right: enemyAccessories,
      operator: "gt",
    },
  },
  abilities: [
    {
      kind: "activated",
      action: true,
      phase: "primary",
      text: "Action. Banish your Relic to prevent draws outside each player's Draw Step until your next turn.",
      effects: [
        {
          type: "banish",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["accessory"],
            cardTypes: ["accessory"],
            subtypes: ["relic"],
            chosen: true,
          },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [{ type: "restrictDrawsToDrawSteps" }],
        },
      ],
    },
  ],
});
