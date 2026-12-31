import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie-enraged.generated.ts";
export const MoxieEnraged = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This card may attach more than one Weapon.",
      clashWeaponLimit: "unlimited",
    },
    {
      kind: "triggered",
      text: "Trigger - Attack: If this card has three or more attached Weapons, you may draw one card.",
      trigger: { event: "attackDeclared" },
      condition: { type: "attachedWeaponCount", comparison: { operator: "gte", value: 3 } },
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "When this card deals clash damage to a Contender, you may reduce the attach cost of the next Weapon you attach this turn by B.",
      trigger: { event: "dealtClashDamageToContender" },
      optional: true,
      effects: [{ type: "nextAttachCostReduction", color: "black", amount: 1 }],
    },
  ],
});
