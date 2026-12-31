//
// Clarity, Elegant Exchange (ac-ac7-006) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-elegant-exchange.generated.ts";

export const ClarityElegantExchange = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "unparsed",
      text: "If the Portal is open, send another non-token Clash card you control to Oblivion. If you do, put target [Death] Clash card with a resource cost of two or less from your Oblivon into play Engaged.",
    },
  ],
});
