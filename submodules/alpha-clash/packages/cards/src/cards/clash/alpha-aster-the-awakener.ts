//
// Alpha Aster, the Awakener (ac-ac6-112) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster-the-awakener.generated.ts";

export const AlphaAsterTheAwakener = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "static",
      text: "While the Portal is open, [Alpha symbol] and [Harbinger symbol] Clash cards you control get Awe Factor 1.",
      condition: { type: "portal", open: true },
      grantKeyword: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["alpha", "harbinger"],
        },
        keyword: "awe-factor",
      },
    },
  ],
});
