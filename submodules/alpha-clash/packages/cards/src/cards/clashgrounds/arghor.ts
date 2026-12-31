//
// Arghor (ac-ac7-073) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/arghor.generated.ts";

export const Arghor = defineCard(acPrintedCard, {
  symbols: ["harbinger"],
  abilities: [
    {
      kind: "triggered",
      text:
        "Trigger - Enter: Target Clash card gets +2/+2 until end of turn. " +
        "You may Ready target engaged Clash card with an initial resource " +
        "cost of three or less. Contenders cannot be attacked until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            zones: ["clash"],
          },
          prompt: "Target Clash card gets +2/+2 until end of turn",
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                controller: "any",
                cardTypes: ["clash"],
                zones: ["clash"],
                chosen: true,
              },
              attack: 2,
              defense: 2,
              duration: "endOfTurn",
            },
          ],
        },
        {
          type: "optional",
          prompt: "Ready target engaged Clash card with an initial resource cost of three or less?",
          effects: [
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "any",
                cardTypes: ["clash"],
                zones: ["clash"],
                status: "engaged",
                costAtMost: 3,
              },
              prompt: "Ready target engaged Clash card",
              effects: [
                {
                  type: "ready",
                  target: {
                    type: "card",
                    controller: "any",
                    cardTypes: ["clash"],
                    zones: ["clash"],
                    chosen: true,
                  },
                },
              ],
            },
          ],
        },
        { type: "preventContenderAttack" },
      ],
    },
    {
      kind: "static",
      text: "[Harbinger Symbol] cards get Close Combat.",
      grantKeyword: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["harbinger"],
        },
        keyword: "close-combat",
      },
    },
  ],
});
