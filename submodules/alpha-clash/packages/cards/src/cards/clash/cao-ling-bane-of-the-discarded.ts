//
// Cao Ling, Bane of the Discarded (ac-ac1-054) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cao-ling-bane-of-the-discarded.generated.ts";

export const CaoLingBaneOfTheDiscarded = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may reveal the top three cards of your deck. If you do, you may add an Accessory with an initial resource cost of four or less from among them to your hand.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            costAtMost: 4,
            zones: ["deck"],
          },
          destination: "hand",
          amount: 1,
        },
      ],
    },
  ],
});
