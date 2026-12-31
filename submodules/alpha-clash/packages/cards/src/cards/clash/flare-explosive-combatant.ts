//
// Flare, Explosive Combatant (ac-ks-ac1-107) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-explosive-combatant.generated.ts";

export const FlareExplosiveCombatant = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "triggered",
      text: "Deal two damage to all other Clash cards.",
      trigger: {
        event: "attackDeclared",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            zones: ["clash"],
            excludeSelf: true,
          },
          amount: 2,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
