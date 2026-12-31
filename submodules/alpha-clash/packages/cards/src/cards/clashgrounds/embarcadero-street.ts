//
// Embarcadero Street (ac-ac3-085) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/embarcadero-street.generated.ts";

export const EmbarcaderoStreet = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may activate the Portal.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "activatePortal",
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the start of each player's turn, they diminish one card.",
      trigger: {
        event: "startOfTurn",
        eachPlayer: true,
      },
      effects: [
        {
          type: "diminish",
          controller: "active",
          amount: 1,
        },
      ],
    },
  ],
});
