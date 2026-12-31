//
// Clarity, the Challenger (ac-vtd1-004-p-black) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-the-challenger.generated.ts";

export const ClarityTheChallenger = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Destroyer]",
    },
    {
      kind: "unparsed",
      text: "If the defending card has a Weapon attached, this gets +1/+0 and Undisputed until the end of the clash.",
    },
    {
      kind: "unparsed",
      text: "You may return a Contender Weapon from your Oblivion to play.",
    },
  ],
});
