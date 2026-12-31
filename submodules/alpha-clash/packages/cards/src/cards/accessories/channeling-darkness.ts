//
// Channeling Darkness (ac-ac7-129) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/channeling-darkness.generated.ts";

export const ChannelingDarkness = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Put two Scarab Counters on this card.\nEngage: Move a Scarab Counter from this card to target Clash card you don't control.\nWhen this has no Scarab Counters on it, send it to Oblivion.",
    },
  ],
});
