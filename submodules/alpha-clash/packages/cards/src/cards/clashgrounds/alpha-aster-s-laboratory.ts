//
// Alpha Aster's Laboratory (ac-ac5-091) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/alpha-aster-s-laboratory.generated.ts";

export const AlphaAsterSLaboratory = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If the Portal is open, whenever an Accessory enters play, you may engage this card. If you do, search your deck for an Accessory with an initial resource cost less than or equal to the Accessory entering play and add it to your hand. When this card leaves play, if you control an [Alpha Aster], put this card into your Resource Zone engaged.",
    },
  ],
});
