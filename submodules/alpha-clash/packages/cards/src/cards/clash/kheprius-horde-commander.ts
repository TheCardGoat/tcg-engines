//
// Kheprius, Horde Commander (ac-ac6-115) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-horde-commander.generated.ts";

export const KhepriusHordeCommander = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "While the Portal is closed, [Kheprius] Clash cards you control get +1/+1.",
      condition: {
        type: "portal",
        open: false,
      },
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          nameIncludes: "Kheprius",
        },
        attack: 1,
        defense: 1,
      },
    },
    {
      kind: "triggered",
      text: "You may put a Clash card with an initial resource cost of one from your hand into play.",
      trigger: {
        event: "victory",
      },
      optional: true,
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            costAtMost: 1,
            zones: ["hand"],
          },
          destination: "clash",
          amount: 1,
        },
      ],
    },
  ],
});
