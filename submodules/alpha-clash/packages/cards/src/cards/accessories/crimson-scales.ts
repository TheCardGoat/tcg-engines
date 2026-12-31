//
// Crimson Scales (ac-ac3-128) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/crimson-scales.generated.ts";

export const CrimsonScales = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Deal one damage to target Clash card.",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      oncePerTurn: true,
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            chosen: true,
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
