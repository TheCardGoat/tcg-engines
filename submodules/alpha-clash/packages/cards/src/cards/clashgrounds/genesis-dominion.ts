//
// Genesis' Dominion (ac-ac7-109) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/genesis-dominion.generated.ts";

export const GenesisDominion = defineCard(acPrintedCard, {
  deckRestrictions: [{ planets: ["Zenith Prime"] }],
  abilities: [
    {
      kind: "static",
      text: "Non-token Clash cards create an Observant War Minion on Victory.",
      grantAbility: {
        target: { type: "card", zones: ["clash"], cardTypes: ["clash"], nonToken: true },
        ability: {
          kind: "triggered",
          text: "Create one 1/1 red War Minion with Observant.",
          trigger: { event: "victory" },
          effects: [
            {
              type: "createTokens",
              amount: 1,
              controller: "friendly",
              token: {
                cardType: "clash",
                name: "War Minion",
                colors: ["red"],
                attack: 1,
                defense: 1,
                keywords: ["observant"],
              },
            },
          ],
        },
      },
    },
    {
      kind: "static",
      text: "War Minion tokens get Daunting while the Portal is open.",
      condition: { type: "portal", open: true },
      grantKeyword: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          tokenOnly: true,
          exactNames: ["War Minion"],
        },
        keyword: "daunting",
      },
    },
  ],
});
