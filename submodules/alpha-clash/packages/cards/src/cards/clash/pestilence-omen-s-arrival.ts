//
// Pestilence, Omen's Arrival (ac-ac4-046) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-omen-s-arrival.generated.ts";

export const PestilenceOmenSArrival = defineCard(acPrintedCard, {
  abilities: [
    // "Each player may discard a card. If they don't, that player's
    // Contender loses two health" — three while the Portal is open.
    {
      kind: "triggered",
      text: "Trigger - Enter: Each player may discard a card. If they don't, that player's Contender loses two health. If the Portal is open, that player's Contender loses three health instead.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "eachPlayerMayDiscard", penalty: 2, portalPenalty: 3 }],
    },
  ],
});
