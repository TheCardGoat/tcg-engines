//
// War's Sash (ac-ac5-139) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/war-s-sash.generated.ts";

export const WarSSash = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "The first time you attach a [Javelin] Contender Weapon each turn, reduce the attach cost by R for each [Javelin] card in your Accessory Zone with a different name until end of turn.",
    },
  ],
});
