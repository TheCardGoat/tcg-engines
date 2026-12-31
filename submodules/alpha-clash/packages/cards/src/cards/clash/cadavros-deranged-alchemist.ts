//
// Cadavros, Deranged Alchemist (ac-ac6-047) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-deranged-alchemist.generated.ts";

export const CadavrosDerangedAlchemist = defineCard(acPrintedCard, {
  symbols: ["savior"],
  abilities: [
    {
      kind: "unparsed",
      text: "Counter - Attack: You may pay G and send a Clash card you control to Oblivion. If you do, your Contender gains X health and you deal X damage to target Clash card you don't control where X is equal to the specific resource cost of the card sent this way.",
    },
  ],
});
