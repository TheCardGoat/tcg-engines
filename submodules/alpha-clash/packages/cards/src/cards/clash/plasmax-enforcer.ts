//
// Plasmax, Enforcer (ac-ac3-100) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/plasmax-enforcer.generated.ts";

export const PlasmaxEnforcer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, you may engage this card. If you do, ready one card in your Resource Zone. You may not activate this effect the turn this card enters play.",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      oncePerTurn: true,
      notTheTurnItEntered: true,
      effects: [
        {
          type: "ready",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["resource"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
