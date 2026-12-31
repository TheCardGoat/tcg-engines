//
// Lemonte, Mocking (ac-tp1-009) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/lemonte-mocking.generated.ts";

export const LemonteMocking = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "This card cannot obstruct.",
    },
    {
      kind: "unparsed",
      text: "Choose a number. Look at the top five cards of your deck. You may reveal a Weapon with an initial resource cost equal to the number chosen. If you do, add it into your hand and put the remaining cards on the bottom of your deck in any order.",
    },
    {
      kind: "unparsed",
      text: "You may attach target Weapon you control to a Clash card you control without paying its attach cost. If you do, deal two damage to your Contender.",
    },
  ],
});
