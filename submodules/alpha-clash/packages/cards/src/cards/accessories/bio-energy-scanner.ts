//
// Bio-Energy Scanner (ac-ac7-160) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/bio-energy-scanner.generated.ts";

export const BioEnergyScanner = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Engage: Send target Clash card you control to Oblivion. If you do, attach a Weapon you control with an attach cost equal or less than the resource cost of the sent card to another Clash card you control.",
    },
  ],
});
