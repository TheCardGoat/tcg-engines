//
// Conquest, the Domineer (ac-ac2-056) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-the-domineer.generated.ts";

export const ConquestTheDomineer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, you may engage this card. If you do, activate the Portal.",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      oncePerTurn: true,
      effects: [
        {
          type: "activatePortal",
        },
      ],
    },
  ],
});
