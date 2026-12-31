//
// Flare, Inferno Warden (ac-ac4-123) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-inferno-warden.generated.ts";

export const FlareInfernoWarden = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Alpha symbol] Clash cards you control can't be the target of Traps your opponents control.",
    },
  ],
});
