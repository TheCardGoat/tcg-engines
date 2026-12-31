//
// Valen Solariel, Lightbringer (ac-ac7-083) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-lightbringer.generated.ts";

export const ValenSolarielLightbringer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Savior Symbol], Exclusive",
    },
    {
      kind: "unparsed",
      text: "Counter - Attack / Play: Engage: Prevent all damage that would be dealt to target Clash card this turn. That card loses all abilities until end of turn. You cannot play or activate cards for the duration of the turn.",
    },
  ],
});
