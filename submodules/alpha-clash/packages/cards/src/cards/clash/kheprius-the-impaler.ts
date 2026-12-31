//
// Kheprius, the Impaler (ac-ac7-121) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-the-impaler.generated.ts";

export const KhepriusTheImpaler = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text:
        "Engage (U): Return a Clash card you control to its owner's hand. " +
        "If you do, this gets Daunting until the start of your next turn.",
      cost: {
        kind: "resources",
        cost: {
          total: 1,
          pips: {
            blue: 1,
          },
        },
      },
      effects: [
        {
          type: "returnToHand",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
        {
          type: "gainKeyword",
          target: { type: "self" },
          keyword: "daunting",
          duration: "startOfGrantedNextTurn",
        },
      ],
    },
  ],
});
