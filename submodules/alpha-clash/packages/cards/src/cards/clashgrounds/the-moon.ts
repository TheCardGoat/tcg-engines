//
// The Moon (ac-ac2-026) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-moon.generated.ts";

export const TheMoon = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever a Clash card attacks and deals clash damage to a Contender, that Clash card's controller may draw one card. This effect only triggers if the Portal is open.",
      trigger: {
        event: "dealtClashDamageToContender",
      },
      observer: {
        cardTypes: ["clash"],
      },
      optional: true,
      choicePlayer: "eventSource",
      condition: {
        type: "portal",
        open: true,
      },
      effects: [
        {
          type: "draw",
          controller: "eventSource",
          amount: 1,
        },
      ],
    },
  ],
});
