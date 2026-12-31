//
// Magnate, Destructive Adversary (ac-ac3-037) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-destructive-adversary.generated.ts";

export const MagnateDestructiveAdversary = defineCard(acPrintedCard, {
  keywords: ["undisputed"],
  abilities: [
    {
      kind: "static",
      text: "During your turn, this card gets +1/+0 for each other Clash card in play.",
      condition: { type: "activeTurn", owner: "friendly" },
      statMod: {
        target: { type: "self" },
        attack: {
          type: "count",
          times: 1,
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            excludeSelf: true,
          },
        },
      },
    },
    {
      kind: "static",
      text: "During your opponent's turn, this card gets +0/+1 for each other Clash card in play.",
      condition: { type: "activeTurn", owner: "opponent" },
      statMod: {
        target: { type: "self" },
        attack: 0,
        defense: {
          type: "count",
          times: 1,
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            excludeSelf: true,
          },
        },
      },
    },
  ],
});
