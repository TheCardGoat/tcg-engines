//
// Conquest, the Undefeated (ac-ac2-059) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-the-undefeated.generated.ts";

export const ConquestTheUndefeated = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Ready this card, then it gets +1/+0 until end of turn.",
      trigger: {
        event: "victory",
      },
      effects: [
        {
          type: "ready",
          target: {
            type: "self",
          },
        },
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
