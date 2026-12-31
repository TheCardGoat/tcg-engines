//
// Kinetic Blast (ac-ac3-134) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/kinetic-blast.generated.ts";

export const KineticBlast = defineCard(acPrintedCard, {
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "card",
        controller: "any",
        cardTypes: ["clash"],
        chosen: true,
      },
      amount: 5,
      damageType: "non-clash",
    },
  ],
});
