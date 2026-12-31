//
// Zenith Prime (ac-ac6-107) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/zenith-prime.generated.ts";

export const ZenithPrime = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Return target Clash card with Bound from your Oblivion to your hand. If you do, draw a card then discard a card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            keywords: ["bound"],
            zones: ["oblivion"],
          },
          destination: "hand",
          amount: 1,
        },
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
        {
          type: "discard",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
