//
// Weapon's Keep (ac-vtd2-004-p-white) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/weapon-s-keep.generated.ts";

export const WeaponSKeep = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Rogue]/[Sentinel]",
    },
    {
      kind: "unparsed",
      text: "(Rogue Symbol) Clash cards get Interception and +1/+1 until the start of your next turn.",
    },
    {
      kind: "unparsed",
      text: "When this card would leave play, you may have your Contender lose two health to return it to your hand instead.",
    },
  ],
});
