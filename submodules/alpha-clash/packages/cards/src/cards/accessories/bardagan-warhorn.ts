//
// Bardagan Warhorn (ac-ac2-113) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/bardagan-warhorn.generated.ts";

export const BardaganWarhorn = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Create one 1/1 red [Harbinger symbol] War Minion Clash token.",
      trigger: {
        event: "enterPlay",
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
    {
      kind: "triggered",
      text: "At the end of your turn, if the Portal is open, create one 1/1 red [Harbinger symbol] War Minion Clash token.",
      trigger: {
        event: "endOfTurn",
      },
      condition: {
        type: "portal",
        open: true,
      },
      recheckConditionOnResolution: true,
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
