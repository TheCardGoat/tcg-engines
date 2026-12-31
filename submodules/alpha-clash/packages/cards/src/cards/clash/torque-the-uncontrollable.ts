//
// Torque, the Uncontrollable (ac-ac1-109) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-the-uncontrollable.generated.ts";

export const TorqueTheUncontrollable = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Deal one damage to your Contender.",
      trigger: {
        event: "enterPlay",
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
      kind: "static",
      text: "When this card would be dealt non-clash damage, prevent that damage instead.",
      preventDamage: {
        target: {
          type: "self",
        },
        damageType: "non-clash",
      },
    },
  ],
});
