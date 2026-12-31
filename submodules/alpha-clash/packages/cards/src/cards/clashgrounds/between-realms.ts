//
// Between Realms (ac-ac7-108) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/between-realms.generated.ts";

export const BetweenRealms = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "You may activate the Portal. If you do, you may return target [Kheprius] Clash card you control to its owner's hand. If you do, draw a card and the next [Kheprius] Clash card you play this turn costs UU less.\nWhen this leaves play, your Contender loses one health.",
    },
  ],
});
