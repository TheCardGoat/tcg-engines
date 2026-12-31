//
// Flare (ac-ac1-099) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare.generated.ts";

export const Flare = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      phase: "primary",
      oncePerTurn: true,
      text: "Once per turn, during your Primary Phase, you may engage this card. If you do, deal one damage to target Clash card or Contender.",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["contender", "clash"],
            chosen: true,
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
