//
// New Mexico Desert (ac-ac2-076) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/new-mexico-desert.generated.ts";

export const NewMexicoDesert = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "At the end of each player's turn, if that player did not declare an attack targeted at a Contender, that player draws one card.",
      trigger: {
        event: "endOfTurn",
      },
      condition: {
        type: "not",
        condition: { type: "contenderAttackedThisTurn", controller: "active" },
      },
      effects: [
        {
          type: "draw",
          controller: "active",
          amount: 1,
        },
      ],
    },
  ],
});
