//
// Valen Solariel, Healing Grace (ac-ac7-082) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-healing-grace.generated.ts";

export const ValenSolarielHealingGrace = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Return a Quick Action from your Oblivion to your hand. If you play a card with the same name this turn, it costs W less.",
    },
  ],
});
