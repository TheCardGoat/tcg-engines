//
// Radiant Fallout (ac-ac3-112) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/radiant-fallout.generated.ts";

export const RadiantFallout = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Each player discards one card, then draws one card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "discard",
          controller: "any",
          amount: 1,
        },
        {
          type: "draw",
          controller: "any",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "When this card leaves play, you may deal three damage to target Clash card.",
      trigger: {
        event: "leavesPlay",
      },
      optional: true,
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            chosen: true,
          },
          amount: 3,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
