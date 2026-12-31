//
// Valen Solariel, Beacon of Hope (ac-ac6-088) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-beacon-of-hope.generated.ts";

export const ValenSolarielBeaconOfHope = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If you played a Basic Action this turn, you may engage target Clash card you don't control.\nOther [Rogue symbol] Clash cards you control get +0/+1.\nAt the start of your turn, your Contender gains one health.",
    },
  ],
});
