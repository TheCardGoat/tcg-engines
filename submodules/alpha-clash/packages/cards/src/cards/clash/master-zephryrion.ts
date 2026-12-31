//
// Master Zephryrion (ac-ac6-171) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephryrion.generated.ts";

export const MasterZephryrion = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: If your Contender is a [Savior Symbol], you may draw a card.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "contenderHasSymbol",
            controller: "friendly",
            symbol: "savior",
          },
          then: [
            {
              type: "optional",
              prompt: "Draw a card?",
              effects: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
          ],
        },
      ],
    },
  ],
});
