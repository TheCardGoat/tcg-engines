//
// Cadavros (ac-ac6-170) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros.generated.ts";

export const Cadavros = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: If your Contender is a [Savior Symbol], you may draw a card.",
      trigger: { event: "enterPlay" },
      condition: { type: "contenderHasSymbol", controller: "friendly", symbol: "savior" },
      recheckConditionOnResolution: true,
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
