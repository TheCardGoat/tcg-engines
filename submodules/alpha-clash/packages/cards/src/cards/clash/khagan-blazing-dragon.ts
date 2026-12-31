//
// Khagan, Blazing Dragon (ac-ac2-029) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/khagan-blazing-dragon.generated.ts";

export const KhaganBlazingDragon = defineCard(acPrintedCard, {
  keywords: ["breakthrough"],
  abilities: [
    {
      kind: "triggered",
      text: "Send target Relic to Oblivion.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["accessory"],
            subtypes: ["relic"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
