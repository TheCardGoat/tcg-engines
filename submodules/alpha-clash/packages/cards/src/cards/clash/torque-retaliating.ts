//
// Torque, Retaliating (ac-ac4-131) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-retaliating.generated.ts";

export const TorqueRetaliating = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "After this card deals clash damage to a Contender, you may deal 3 to another friendly Clash.",
      trigger: { event: "dealtClashDamageToContender" },
      optional: true,
      effects: [
        {
          type: "dealDamage",
          damageType: "non-clash",
          amount: 3,
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            controller: "friendly",
            chosen: true,
            excludeSelf: true,
          },
          thenIfDefeated: [
            {
              type: "optional",
              prompt: "Deal damage equal to the defeated card's initial cost?",
              effects: [
                {
                  type: "dealDamage",
                  damageType: "non-clash",
                  amount: { type: "eventCardProperty", property: "resourceCostTotal" },
                  target: { type: "contenderOrClash", chosen: true },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
