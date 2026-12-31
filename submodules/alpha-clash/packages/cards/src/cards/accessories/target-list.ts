//
// Target List (ac-ac3-102) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/target-list.generated.ts";

export const TargetList = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Put one Bounty Counter on target Clash card you don't control.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
          counter: "bounty",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever a Clash card you don't control with a Bounty Counter is defeated, choose one — Draw one card. Ready one card in your Resource Zone. Target opponent diminishes one card.",
      trigger: {
        event: "defeated",
      },
      observer: {
        controller: "opponent",
        hasCounter: "bounty",
      },
      effects: [
        {
          type: "chooseOne",
          prompt: "Bounty collected",
          options: [
            {
              label: "Draw one card",
              effects: [
                {
                  type: "draw",
                  controller: "friendly",
                  amount: 1,
                },
              ],
            },
            {
              label: "Ready one card in your Resource Zone",
              effects: [
                {
                  type: "ready",
                  target: {
                    type: "card",
                    controller: "friendly",
                    zones: ["resource"],
                    status: "engaged",
                    limit: 1,
                  },
                },
              ],
            },
            {
              label: "Target opponent diminishes one card",
              effects: [
                {
                  type: "diminish",
                  controller: "opponent",
                  amount: 1,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
