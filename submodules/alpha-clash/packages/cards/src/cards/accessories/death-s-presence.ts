//
// Death's Presence (ac-sotv-007) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/death-s-presence.generated.ts";

export const DeathSPresence = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Harbinger]",
    },
    {
      kind: "unparsed",
      text: "You may activate the Portal.",
    },
    {
      kind: "unparsed",
      text: "The Portal can‚Äôt be activated except by this card's effects.",
    },
    {
      kind: "unparsed",
      text: "At the start of your turn, you may send a Clash card you control to Oblivion. If you don‚Äôt, send this to Oblivion.",
    },
  ],
});
