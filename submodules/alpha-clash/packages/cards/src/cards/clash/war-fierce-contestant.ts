//
// War, Fierce Contestant (ac-sotv-041) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-fierce-contestant.generated.ts";

export const WarFierceContestant = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Harbinger]",
    },
    {
      kind: "unparsed",
      text: "While your Contender does not have a Weapon attached, this gets Close Combat.",
    },
    {
      kind: "unparsed",
      text: "Attach a Weapon you control with a resource cost two or less.",
    },
  ],
});
