//
// War, the Intensifier (ac-ac2-109) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-the-intensifier.generated.ts";

export const WarTheIntensifier = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "(Harbinger symbol) Clash cards you control get +1/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["harbinger"],
        },
        attack: 1,
        defense: 1,
      },
    },
    {
      kind: "triggered",
      text: "Trigger - Attack: Create one 1/1 red (Harbinger symbol) War Minion Clash token.",
      trigger: { event: "attackDeclared" },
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
