//
// Flame Shield (ac-ac4-055) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/flame-shield.generated.ts";

export const FlameShield = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Send this attached Contender Weapon to Oblivion. If you do, send target attacking Clash card to Oblivion.",
      counter: "attack",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "source",
          },
        },
        {
          type: "sendToOblivion",
          target: {
            type: "attacking",
          },
        },
      ],
    },
  ],
});
