//
// Gamma Fire (ac-ac3-047) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/gamma-fire.generated.ts";

export const GammaFire = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever the attached Contender attacks, you may engage this card. If you do, deal one damage to all Clash cards defending player controls.",
      trigger: {
        event: "attackDeclared",
      },
      condition: {
        type: "hostIsAttacker",
      },
      optional: true,
      effects: [
        {
          type: "engage",
          target: {
            type: "source",
          },
        },
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
