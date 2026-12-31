//
// Shadowblade (ac-ac6-169) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade.generated.ts";

export const Shadowblade = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: If your Contender is a [Destroyer Symbol], you may draw a card.",
      trigger: { event: "enterPlay" },
      condition: { type: "contenderHasSymbol", controller: "friendly", symbol: "destroyer" },
      recheckConditionOnResolution: true,
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
