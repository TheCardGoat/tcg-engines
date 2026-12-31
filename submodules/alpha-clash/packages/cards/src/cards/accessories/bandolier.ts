//
// Bandolier (ac-ac5-021) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/bandolier.generated.ts";

export const Bandolier = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Put an Accessory from your Oblivion with [Grenade] in its name into play.\nOpponents' Clash cards can attach one additional Weapon you control.",
    },
  ],
});
