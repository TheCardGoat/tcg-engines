//
// War, the Potentiator (ac-ac2-110) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-the-potentiator.generated.ts";

export const WarThePotentiator = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "(Harbinger symbol) Clash cards you control get +0/+1 until end of turn.",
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
            chosen: true,
          },
          attack: 0,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
