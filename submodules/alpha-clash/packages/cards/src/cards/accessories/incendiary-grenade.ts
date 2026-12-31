//
// Incendiary Grenade (ac-ac5-142) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { toss, enemyHost, spent } from "../../authoring/grenades.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/incendiary-grenade.generated.ts";

export const IncendiaryGrenade = defineCard(acPrintedCard, {
  abilities: [
    toss,
    {
      kind: "triggered",
      text: "When the opposing host obstructs, deal 4 damage to it and send this to Oblivion.",
      condition: {
        type: "allOf",
        conditions: [enemyHost, { type: "isObstructor", target: { type: "self" } }],
      },
      trigger: { event: "obstructDeclared" },
      effects: [
        {
          type: "dealDamage",
          amount: 4,
          damageType: "non-clash",
          target: { type: "capturedHost" },
        },
        spent,
      ],
    },
  ],
});
