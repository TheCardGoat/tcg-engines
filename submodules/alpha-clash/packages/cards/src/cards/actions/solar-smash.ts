//
// Solar Smash (ac-ac1-118) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/solar-smash.generated.ts";

export const SolarSmash = defineCard(acPrintedCard, {
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "card",
        controller: "any",
        cardTypes: ["contender", "clash"],
        chosen: true,
      },
      amount: 3,
      damageType: "non-clash",
    },
  ],
});
