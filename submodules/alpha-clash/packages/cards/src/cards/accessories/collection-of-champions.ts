//
// Collection of Champions (ac-ac6-091) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/collection-of-champions.generated.ts";

export const CollectionOfChampions = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive",
    },
    {
      kind: "unparsed",
      text: "Whenever you resolve a Trigger - Victory effect, you may engage this card. If you do, ready target card with a Weapon attached.",
    },
  ],
});
