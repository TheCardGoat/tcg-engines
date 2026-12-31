//
// Kheprius, Rise Again (ac-ac7-120) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-rise-again.generated.ts";

export const KhepriusRiseAgain = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "The first time you return a Clash card you control to your hand from play each turn, you may ready this.",
    },
  ],
});
