//
// HERE COMES THE BOOM! (ac-ac1-119) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/here-comes-the-boom.generated.ts";

export const HereComesTheBoom = defineCard(acPrintedCard, {
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "card",
        controller: "any",
        cardTypes: ["clash"],
        zones: ["clash"],
      },
      amount: 5,
      damageType: "non-clash",
    },
  ],
});
