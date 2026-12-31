//
// Master Zephyrion, Unshaken (ac-vtd2-012-p-white) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-unshaken.generated.ts";

export const MasterZephyrionUnshaken = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "While it's not your turn, this gets +1/+1.",
      condition: { type: "activeTurn", owner: "opponent" },
      statMod: {
        target: { type: "self" },
        attack: 1,
        defense: 1,
      },
    },
    {
      kind: "triggered",
      text: "At the start of each opponent's turn, ready this card.",
      trigger: { event: "startOfTurn", eachPlayer: true },
      condition: { type: "activeTurn", owner: "opponent" },
      effects: [{ type: "ready", target: { type: "self" } }],
    },
  ],
});
