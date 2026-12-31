//
// Torque, Redirecting Damage (ac-ac1-102) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-redirecting-damage.generated.ts";

export const TorqueRedirectingDamage = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Defeat: Draw one card.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "When this card is obstructed by one or more of your opponent's Clash cards, increase this card's attack power by an amount equal to the total attack power of all cards obstructing it.",
      trigger: {
        event: "obstructDeclared",
      },
      condition: {
        type: "isAttacker",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: {
            type: "sumProperty",
            target: {
              type: "obstructors",
              controller: "opponent",
              cardTypes: ["clash"],
            },
            property: "attack",
          },
          duration: "endOfClash",
        },
      ],
    },
  ],
});
