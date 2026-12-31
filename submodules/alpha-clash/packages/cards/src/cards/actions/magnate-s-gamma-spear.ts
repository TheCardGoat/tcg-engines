//
// Magnate's Gamma Spear (ac-ac1-041) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/magnate-s-gamma-spear.generated.ts";

export const MagnateSGammaSpear = defineCard(acPrintedCard, {
  effects: [
    {
      type: "effectGroup",
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["contender", "clash"],
            characterName: "Magnate",
            chosen: true,
          },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
        {
          type: "optional",
          prompt: "Draw a card?",
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
