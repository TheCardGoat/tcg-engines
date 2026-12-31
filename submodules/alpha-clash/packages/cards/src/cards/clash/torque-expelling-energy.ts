//
// Torque, Expelling Energy (ac-ac1-106) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
// Enrage 1 is carried by the printed keywordValues (704.6).
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-expelling-energy.generated.ts";

export const TorqueExpellingEnergy = defineCard(acPrintedCard, {
  keywordValues: { enrage: 1 },
  abilities: [
    // The chosen Contender/Clash card binds at play time (rule 113.6).
    {
      kind: "triggered",
      text: "Trigger - Defeat: You may deal two damage to target Contender or Clash card.",
      trigger: { event: "defeated" },
      optional: true,
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash", "contender"],
            chosen: true,
          },
          amount: 2,
          damageType: "clash",
        },
      ],
    },
  ],
});
