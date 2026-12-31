//
// Pestilence, World Degrader (ac-ac2-035) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-world-degrader.generated.ts";

export const PestilenceWorldDegrader = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever a Clash card an opponent controls is defeated, this card gets +1/+1 until end of turn.",
      trigger: {
        event: "defeated",
      },
      observer: {
        controller: "opponent",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the start of your turn, you may activate the Portal.",
      trigger: {
        event: "startOfTurn",
      },
      optional: true,
      effects: [
        {
          type: "activatePortal",
        },
      ],
    },
  ],
});
