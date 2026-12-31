//
// Thragor, Striking Through (ac-ac6-021) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-striking-through.generated.ts";

export const ThragorStrikingThrough = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "This card does not ready during your Ready Step unless you choose to have your Contender lose two health. If you do, ready this card.",
    },
  ],
});
