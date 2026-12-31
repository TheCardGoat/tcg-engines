//
// Medal of Honor (ac-ac5-023) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/medal-of-honor.generated.ts";

export const MedalOfHonor = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Whenever an opposing Clash card is defeated, you may engage this card.",
    },
    {
      kind: "unparsed",
      text: "While this card is engaged, [Alpha Hunter symbol] and [Rogue symbol] Clash cards you control get +0/+1.",
    },
  ],
});
