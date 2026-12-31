//
// Bardaga (ac-ac6-003) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/bardaga.generated.ts";

export const Bardaga = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If you control less Clash cards than target opponent, that player must send a Clash card they control to Oblivion.\nAt the start of your turn, target [Discarded symbol] Clash card gets +2/+1 until end of turn.",
    },
  ],
});
