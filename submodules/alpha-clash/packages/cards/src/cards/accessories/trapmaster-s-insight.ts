//
// Trapmaster's Insight (ac-ac7-165) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/trapmaster-s-insight.generated.ts";

export const TrapmasterSInsight = defineCard(acPrintedCard, {
  abilities: [
    // The Discover trigger stashes a one-shot reduction consumed by the next
    // non-Ambush Trap activation (responses use the trapActivation scope).
    {
      kind: "static",
      text: "When a Trap deals damage, it deals one additional damage.",
      trapDamageBonus: 1,
    },
    {
      kind: "triggered",
      text: "When you Discover, the next non-Ambush Trap you activate this turn costs R less.",
      trigger: { event: "discoverResolved" },
      observer: { controller: "friendly" },
      effects: [
        {
          type: "nextCostReduction",
          controller: "friendly",
          amount: 1,
          cardAlternatives: [{ cardTypes: ["accessory"], subtypes: ["trap"] }],
          color: "red",
          untilEndOfTurn: true,
          scope: "trapActivation",
        },
      ],
    },
  ],
});
