//
// Mecha Drailia (ac-ac6-105) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/mecha-drailia.generated.ts";

export const MechaDrailia = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "While attacking a Clash card with a Bounty Counter, [Mecha Drailia] cards get +1/+1.",
    },
    {
      kind: "unparsed",
      text: "When this card would leave play, put a Bounty Counter on target Clash card you don't control.",
    },
  ],
});
