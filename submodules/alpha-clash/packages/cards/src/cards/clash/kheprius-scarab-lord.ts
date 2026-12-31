//
// Kheprius, Scarab Lord (ac-ac6-116) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-scarab-lord.generated.ts";

export const KhepriusScarabLord = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "You may pay U and draw a card. If you do, this card gets +1/+1 until the start of your next turn.",
      cost: { kind: "resources", cost: { total: 1, pips: { blue: 1 } } },
      effects: [
        { type: "draw", controller: "friendly", amount: 1 },
        {
          type: "modifyStats",
          target: { type: "self" },
          attack: 1,
          defense: 1,
          duration: "startOfGrantedNextTurn",
        },
      ],
    },
  ],
});
