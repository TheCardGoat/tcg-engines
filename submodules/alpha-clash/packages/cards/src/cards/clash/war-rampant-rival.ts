//
// War, Rampant Rival (ac-ac4-133) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-rampant-rival.generated.ts";

export const WarRampantRival = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever a War Minion Clash token is defeated, this card gets +0/+1 until end of turn.",
      trigger: {
        event: "defeated",
      },
      observer: {
        controller: "friendly",
        tokenOnly: true,
        nameIncludes: "War Minion",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: 0,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Create one 1/1 red [Harbinger symbol] War Minion Clash token.",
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
