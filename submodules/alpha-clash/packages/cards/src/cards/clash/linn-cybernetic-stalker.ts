//
// LINN, Cybernetic Stalker (ac-ac3-090) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-cybernetic-stalker.generated.ts";

export const LinnCyberneticStalker = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If there is a Bounty Counter on a Clash card you don't control, draw one card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "cardCount",
            target: {
              type: "card",
              controller: "opponent",
              cardTypes: ["clash"],
              hasCounter: "bounty",
            },
            comparison: {
              operator: "gte",
              value: 1,
            },
          },
          then: [
            {
              type: "draw",
              controller: "friendly",
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
});
