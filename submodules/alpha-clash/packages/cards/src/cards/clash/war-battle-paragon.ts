//
// War, Battle Paragon (ac-ac3-126) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-battle-paragon.generated.ts";

export const WarBattleParagon = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This card gets Undisputed as long as you control three or more Clash tokens.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          tokenOnly: true,
        },
        comparison: {
          operator: "gte",
          value: 3,
        },
      },
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "undisputed",
      },
    },
  ],
});
