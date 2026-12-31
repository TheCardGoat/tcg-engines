//
// Marcus, Always Ready (ac-sotv-030) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/marcus-always-ready.generated.ts";

export const MarcusAlwaysReady = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Damage dealt to target card can‚Äôt be prevented this turn.",
    },
  ],
});
