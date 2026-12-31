//
// Conquest, Intrepid Titan (ac-ac2-057) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-intrepid-titan.generated.ts";

export const ConquestIntrepidTitan = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "This card gets +2/+0 until end of turn.",
      trigger: {
        event: "obstructDeclared",
      },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: 2,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
  keywords: ["interception"],
});
