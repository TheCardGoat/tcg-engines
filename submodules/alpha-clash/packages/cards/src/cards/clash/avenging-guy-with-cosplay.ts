//
// Avenging Guy with Cosplay (ac-tp1-007) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avenging-guy-with-cosplay.generated.ts";

export const AvengingGuyWithCosplay = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This card gets +1/+1 for each card attached to your Contender.",
      statMod: {
        target: { type: "self" },
        attack: {
          type: "count",
          target: { type: "card", controller: "friendly", attachedToContender: true },
          times: 1,
        },
        defense: {
          type: "count",
          target: { type: "card", controller: "friendly", attachedToContender: true },
          times: 1,
        },
      },
    },
  ],
});
