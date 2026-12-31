//
// Clarity, Inspiring Leader (ac-ac2-054) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-inspiring-leader.generated.ts";

export const ClarityInspiringLeader = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Another target Clash card you control gets +2/+0 until end of turn.",
      trigger: {
        event: "attackDeclared",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            excludeSelf: true,
            chosen: true,
          },
          attack: 2,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
