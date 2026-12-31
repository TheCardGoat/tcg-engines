//
// Torque, Forceful Hitter (ac-ac2-105) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-forceful-hitter.generated.ts";

export const TorqueForcefulHitter = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever a Clash card is defeated by non-clash damage, deal one damage to target Contender.",
      trigger: {
        event: "defeated",
      },
      observer: {
        cardTypes: ["clash"],
      },
      condition: {
        type: "eventCardHasPhaseDamage",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "contender",
            controller: "any",
            chosen: true,
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
