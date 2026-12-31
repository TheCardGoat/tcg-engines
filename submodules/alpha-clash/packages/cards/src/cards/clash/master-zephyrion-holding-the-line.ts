import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-holding-the-line.generated.ts";

export const MasterZephyrionHoldingTheLine = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "While it is not your turn, this gets +1/+1.",
      condition: { type: "activeTurn", owner: "opponent" },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
    {
      kind: "triggered",
      text: "At the start of each opponent turn, ready this.",
      trigger: { event: "startOfTurn", opponentTurn: true },
      effects: [{ type: "ready", target: { type: "self" } }],
    },
  ],
});
