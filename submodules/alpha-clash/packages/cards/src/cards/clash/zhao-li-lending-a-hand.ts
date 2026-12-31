//
// Zhao Li, Lending a Hand (ac-ac3-072) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/zhao-li-lending-a-hand.generated.ts";

export const ZhaoLiLendingAHand = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may reveal a [Cao Ling] Clash card from the top five cards of your deck and put it into your hand.",
      trigger: {
        event: "defeated",
      },
      optional: true,
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Cao Ling",
            zones: ["deck"],
          },
          destination: "hand",
          amount: 1,
        },
      ],
    },
  ],
});
