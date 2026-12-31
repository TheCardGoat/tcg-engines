//
// Magnate, Convoker (ac-ac2-030) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-convoker.generated.ts";

export const MagnateConvoker = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Put target non-Clash Buff Action with an initial resource cost of three or less from your Oblivion on top of your deck.",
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
            cardTypes: ["action"],
            excludeSubtypes: ["clash-buff"],
            costAtMost: 3,
            zones: ["oblivion"],
          },
          destination: "topOfDeck",
          amount: 1,
        },
      ],
    },
  ],
});
