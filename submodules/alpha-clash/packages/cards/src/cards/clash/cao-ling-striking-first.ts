import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cao-ling-striking-first.generated.ts";
export const CaoLingStrikingFirst = defineCard(acPrintedCard, {
  abilities: [
    { kind: "static", text: "This card can attach one additional Weapon.", clashWeaponLimit: 2 },
    {
      kind: "static",
      text: "If this card has two or more attached Weapons, it gets Superspeed.",
      condition: { type: "attachedWeaponCount", comparison: { operator: "gte", value: 2 } },
      grantKeyword: { target: { type: "source" }, keyword: "superspeed" },
    },
  ],
});
