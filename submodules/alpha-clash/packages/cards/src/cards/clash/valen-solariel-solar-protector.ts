//
// Valen Solariel, Solar Protector (ac-ac7-085) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-solar-protector.generated.ts";

export const ValenSolarielSolarProtector = defineCard(acPrintedCard, {
  symbols: ["savior"],
  abilities: [
    {
      kind: "unparsed",
      text: "Engage (X): Target Contender gains X health. If X was three or greater, this gets Daunting until the start of your next turn.",
    },
  ],
});
