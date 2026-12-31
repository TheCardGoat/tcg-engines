//
// Haven, Stocking Up (ac-ac2-084) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-stocking-up.generated.ts";

export const HavenStockingUp = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may put two Collection Counters on target Relic you control.",
      trigger: {
        event: "victory",
      },
      optional: true,
      effects: [
        {
          type: "addCounters",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["relic"],
            zones: ["accessory"],
          },
          counter: "collection",
          amount: 2,
        },
      ],
    },
  ],
});
