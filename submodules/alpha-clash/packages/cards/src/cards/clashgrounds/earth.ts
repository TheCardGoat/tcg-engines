//
// Earth (ac-ac7-002) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/earth.generated.ts";

export const Earth = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "unparsed",
      text: "You may activate the Portal.",
    },
    {
      kind: "unparsed",
      text: "You may send target [Death] or [Clarity] Clash card you control to Oblivion. If you do, foretell two cards and target Contender gains two health.",
    },
  ],
});
