//
// Haven, Improvising (ac-ac2-081) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-improvising.generated.ts";

export const HavenImprovising = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may remove three Collection Counters from target Relic you control. If you do, target Contender gains three health.",
      trigger: {
        event: "defeated",
      },
      optional: true,
      cost: {
        kind: "removeCounters",
        target: {
          type: "declared",
          index: 0,
          selector: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["relic"],
            chosen: true,
          },
        },
        counter: "collection",
        amount: 3,
      },
      effects: [
        {
          type: "gainHealth",
          controller: "friendly",
          target: {
            type: "declared",
            index: 1,
            selector: { type: "contender", controller: "any", chosen: true },
          },
          amount: 3,
        },
      ],
    },
  ],
});
