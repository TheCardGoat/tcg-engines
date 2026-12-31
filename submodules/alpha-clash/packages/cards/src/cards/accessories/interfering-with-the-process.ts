//
// Interfering with the Process (ac-ac4-079) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/interfering-with-the-process.generated.ts";

export const InterferingWithTheProcess = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If a card would enter play with a Trigger - Enter effect, that effect does not trigger.",
    },
  ],
});
