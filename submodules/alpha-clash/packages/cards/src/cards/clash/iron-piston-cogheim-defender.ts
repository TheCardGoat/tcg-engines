//
// Iron Piston, Cogheim Defender (ac-ac6-013) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-cogheim-defender.generated.ts";

export const IronPistonCogheimDefender = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Breakthrough, Irrefutable",
    },
    {
      kind: "unparsed",
      text: "While you don't have Magnitude 10, this card can't obstruct.",
    },
    {
      kind: "unparsed",
      text: "While you don't have Magnitude 20, this card can't attack.",
    },
  ],
});
