//
// Incoming Mortar (ac-ac4-144) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/incoming-mortar.generated.ts";

export const IncomingMortar = defineCard(acPrintedCard, {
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
});
