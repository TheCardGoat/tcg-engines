//
// Areson, Call to Arms (ac-ac7-148) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/areson-call-to-arms.generated.ts";

export const AresonCallToArms = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "If the Portal is open, create one 1/1 red [Harbinger Symbol] War Minion Clash token.",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "portal",
            open: true,
          },
          then: [
            {
              type: "createTokens",
              token: {
                name: "War Minion",
                cardType: "clash",
                attack: 1,
                defense: 1,
                colors: ["red"],
                affiliation: "harbinger",
              },
              amount: 1,
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Create one 1/1 red [Harbinger Symbol] War Minion Clash token.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "createTokens",
          token: {
            name: "War Minion",
            cardType: "clash",
            attack: 1,
            defense: 1,
            colors: ["red"],
            affiliation: "harbinger",
          },
          amount: 1,
        },
      ],
    },
  ],
});
