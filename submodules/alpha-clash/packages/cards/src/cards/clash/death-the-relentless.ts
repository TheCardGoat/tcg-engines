//
// Death, the Relentless (ac-ac2-011) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-the-relentless.generated.ts";

export const DeathTheRelentless = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Search your deck for a card with the same name as this card and put it into your hand.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            nameIncludes: "Death, the Relentless",
            zones: ["deck"],
          },
          destination: "hand",
          amount: 1,
        },
      ],
    },
  ],
});
