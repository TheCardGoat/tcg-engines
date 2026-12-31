//
// Genesis, Scheming Strategist (ac-ac4-096) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-scheming-strategist.generated.ts";

export const GenesisSchemingStrategist = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "While the Portal is open, negate Trigger - Attack effects during the opposing turn.",
      condition: {
        type: "allOf",
        conditions: [
          { type: "portal", open: true },
          { type: "activeTurn", owner: "opponent" },
        ],
      },
      negateAttackTriggers: true,
    },
    {
      kind: "static",
      text: "Non-Clash Buff Actions played from your Resource Zone cost U less.",
      playCostReduction: {
        target: {
          type: "card",
          zones: ["resource"],
          controller: "friendly",
          cardTypes: ["action"],
          excludeSubtypes: ["clash-buff"],
        },
        color: "blue",
        amount: 1,
      },
    },
  ],
});
