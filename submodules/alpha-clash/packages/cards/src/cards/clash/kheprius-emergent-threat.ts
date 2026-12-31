//
// Kheprius, Emergent Threat (ac-ac7-116) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-emergent-threat.generated.ts";

export const KhepriusEmergentThreat = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If you returned a Clash card to your hand from play this turn, you may play a Clash card with a resource cost of one from your hand without paying its cost.\nWhen a Clash card you don't control with a Scarab Counter leaves play, put a Scarab Counter on another target Clash card you don't control.",
    },
  ],
});
