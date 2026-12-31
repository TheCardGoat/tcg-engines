//
// Zhao Li, Engaging (ac-ac4-077) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/zhao-li-engaging.generated.ts";

export const ZhaoLiEngaging = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "If you control a [Cao Ling] Clash card, this card gets Close Combat.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          nameIncludes: "Cao Ling",
        },
        comparison: {
          operator: "gte",
          value: 1,
        },
      },
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "close-combat",
      },
    },
  ],
});
