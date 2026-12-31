//
// Torque, Energy Overflowing (ac-ac1-105) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-energy-overflowing.generated.ts";

export const TorqueEnergyOverflowing = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: Deal one damage to your Contender.",
      trigger: {
        event: "attackDeclared",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "contender",
            controller: "friendly",
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
    {
      kind: "triggered",
      text: "When this card is obstructed by one or more of your opponent's Clash cards, deal one damage to each Clash card obstructing it.",
      trigger: {
        event: "obstructDeclared",
      },
      condition: {
        type: "isAttacker",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "obstructors",
            controller: "opponent",
            cardTypes: ["clash"],
          },
          amount: 1,
          damageType: "clash",
        },
      ],
    },
  ],
});
