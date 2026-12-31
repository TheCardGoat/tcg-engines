//
// Valen Solariel, Sunborn Paladin (ac-ac6-090) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-sunborn-paladin.generated.ts";

export const ValenSolarielSunbornPaladin = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If your Contender has less health than target opposing Contender, you may engage target Clash card you don't control.\nWhen an effect you control engages an opposing Clash card for the first time each turn, this card gets +2/+2 until the end of the next clash this turn.",
    },
  ],
});
