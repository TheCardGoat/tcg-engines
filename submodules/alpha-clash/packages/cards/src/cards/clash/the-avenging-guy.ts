//
// The Avenging Guy (ac-ac1-029) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-avenging-guy.generated.ts";

export const TheAvengingGuy = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Choose another target Clash card you control. That card gets +2/+1 until end of turn.",
      trigger: {
        event: "enterPlay",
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
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
