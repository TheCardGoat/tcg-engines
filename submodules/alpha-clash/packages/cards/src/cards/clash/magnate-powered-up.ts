//
// Magnate, Powered Up (ac-ac7-059) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-powered-up.generated.ts";

export const MagnatePoweredUp = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This gets +1/+1 for each card attached to your Contender.",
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
