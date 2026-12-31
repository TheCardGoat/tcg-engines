//
// Doomcaster, Oceanwrath Incarnate (ac-ac6-012) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-oceanwrath-incarnate.generated.ts";

export const DoomcasterOceanwrathIncarnate = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "When an opponent's Clash card with a Weapon attached would take non-clash damage, it takes double that damage instead.",
    },
  ],
});
