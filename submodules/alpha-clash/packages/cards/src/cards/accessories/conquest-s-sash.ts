//
// Conquest's Sash (ac-ac3-074) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/conquest-s-sash.generated.ts";

export const ConquestSSash = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Whenever your Contender deals clash damage to an opponent's Contender, you may engage this card. If you do, draw one card.",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
