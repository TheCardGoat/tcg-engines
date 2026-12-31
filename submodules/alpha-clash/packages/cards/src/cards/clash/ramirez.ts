//
// Ramirez (ac-tp1-003) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/ramirez.generated.ts";

export const Ramirez = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Flip target face-down card an opponent controls. If that card is a Clash card, you may engage this card. If you do, target player may draw a card.",
    },
    {
      kind: "triggered",
      text: "Clash cards you control get +1/+1 until end of turn.",
      trigger: {
        event: "defeated",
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
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
