//
// Paul, Helping Out (ac-ac4-130) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/paul-helping-out.generated.ts";

export const PaulHelpingOut = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Attach target Weapon you control to another target [Alpha Hunter symbol] Clash card you control without paying that Weapon's attach cost.",
    },
  ],
});
