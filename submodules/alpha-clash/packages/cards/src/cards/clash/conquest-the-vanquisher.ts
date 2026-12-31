//
// Conquest, the Vanquisher (ac-ac3-067) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-the-vanquisher.generated.ts";

export const ConquestTheVanquisher = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Ready this card.",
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
      ],
    },
  ],
});
