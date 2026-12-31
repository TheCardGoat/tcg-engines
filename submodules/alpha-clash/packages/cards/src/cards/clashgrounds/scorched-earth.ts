//
// Scorched Earth (ac-ac2-099) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/scorched-earth.generated.ts";

export const ScorchedEarth = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "If a source you control would deal non-clash damage to a Contender or Clash card you don't control, it deals that much damage plus one instead.",
      damageAdjustment: {
        damageType: "non-clash",
        amount: 1,
      },
    },
  ],
});
