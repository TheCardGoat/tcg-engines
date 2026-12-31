//
// Dark Domain (ac-ac2-002) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/dark-domain.generated.ts";

export const DarkDomain = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If the Portal is open, send a Clash card you control to Oblivion, then put a Clash card with an initial resource cost of two or less from your Oblivion into play.",
      trigger: {
        event: "enterPlay",
      },
      condition: {
        type: "portal",
        open: true,
      },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            limit: 1,
          },
        },
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            costAtMost: 2,
            zones: ["oblivion"],
          },
          destination: "clash",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever a player plays a Clash card, their Contender loses one health.",
      trigger: {
        event: "cardPlayed",
      },
      observer: {
        controller: "friendly",
        cardTypes: ["clash"],
      },
      effects: [
        {
          type: "loseHealth",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever a player plays a Clash card, their Contender loses one health.",
      trigger: {
        event: "cardPlayed",
      },
      observer: {
        controller: "opponent",
        cardTypes: ["clash"],
      },
      effects: [
        {
          type: "loseHealth",
          controller: "opponent",
          amount: 1,
        },
      ],
    },
  ],
});
