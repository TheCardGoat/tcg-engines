//
// Valiant Dagger (ac-ac3-078) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/valiant-dagger.generated.ts";

export const ValiantDagger = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'Attached Clash card gets, "When this Clash card deals clash damage to a Contender, draw one card."',
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "When this Clash card deals clash damage to a Contender, draw one card.",
          trigger: { event: "dealtClashDamageToContender" },
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      },
    },
  ],
});
