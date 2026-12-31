//
// Machina, Seizing a Chance (ac-ac4-126) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/machina-seizing-a-chance.generated.ts";

export const MachinaSeizingAChance = defineCard(acPrintedCard, {
  keywords: ["observant"],
  abilities: [
    {
      kind: "unparsed",
      text: "Observant",
    },
    {
      kind: "unparsed",
      text: "Send up to one target Clash card you control, up to one target Accessory you control, and up to one target Clashground you control to Oblivion. If three permanents were sent to Oblivion this way, this card loses Observant until end of turn.",
    },
  ],
});
