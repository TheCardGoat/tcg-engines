//
// Inside Dr. Reynolds' Office (ac-ac5-121) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/inside-dr-reynolds-office.generated.ts";

export const InsideDrReynoldsOffice = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Diminish three cards.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "diminish",
          controller: "friendly",
          amount: 3,
        },
      ],
    },
    {
      kind: "static",
      text: "[Torque] cards get +1/+0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash", "contender"],
          nameIncludes: "Torque",
        },
        attack: 1,
      },
    },
    {
      kind: "triggered",
      text: "When this Clashground is sent to Oblivion, you may return target Clash Buff from your Oblivion to your hand.",
      trigger: {
        event: "leavesPlay",
      },
      optional: true,
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["action"],
            subtypes: ["clash-buff"],
            zones: ["oblivion"],
          },
          destination: "hand",
          amount: 1,
        },
      ],
    },
  ],
});
