//
// Bioluminescent Burst (ac-ac7-060) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/bioluminescent-burst.generated.ts";

export const BioluminescentBurst = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive",
    },
    {
      kind: "unparsed",
      text: "Create two 0/1 green Synthorian Clash tokens.\nWhen you attach a Weapon for the first time each turn, create a 0/1 green Synthorian Clash token.",
    },
  ],
});
