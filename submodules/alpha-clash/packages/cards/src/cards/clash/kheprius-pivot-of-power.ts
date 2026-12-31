//
// Kheprius, Pivot of Power (ac-ac7-119) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-pivot-of-power.generated.ts";

export const KhepriusPivotOfPower = defineCard(acPrintedCard, {
  keywords: ["irrefutable"],
  abilities: [
    {
      kind: "unparsed",
      text: "Irrefutable",
    },
    {
      kind: "unparsed",
      text: "Reduce the cost of this card by U for each Scarab Counter you control on cards you don't control.",
    },
    {
      kind: "unparsed",
      text: "Return up to three target Clash cards with Scarab Counters to their owner's hands. Those players can't play cards with those names until the start of your next turn.",
    },
  ],
});
