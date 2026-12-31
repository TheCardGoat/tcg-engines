//
// The Whisper Network's Agenda (ac-ac6-062) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/the-whisper-network-s-agenda.generated.ts";

export const TheWhisperNetworkSAgenda = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Safeguard",
    },
    {
      kind: "unparsed",
      text: "Exhaust this card.\nEngage: Banish this card. If you do, pay an amount of resources equal to the initial resource cost of target Clash card an opponent controls. If you do, gain control of that card and ready it.",
    },
  ],
});
