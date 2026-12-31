//
// Amplifier (ac-ac5-109) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/amplifier.generated.ts";

export const Amplifier = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If an opponent activated the Portal, [Alpha symbol] Clash cards you control get +1/+0 until end of turn.\nWhenever you discard a card from an opponent's card effect, draw a card.",
    },
  ],
});
