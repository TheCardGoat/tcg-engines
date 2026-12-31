import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/guardian-angel-herald-of-judgment.generated.ts";

export const GuardianAngelHeraldOfJudgment = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  keywords: ["flight", "irrefutable", "siege"],
  keywordValues: { siege: 2 },
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Enter: Deal seven unpreventable damage to a Clash card. If defeated, the target player diminishes its specific resource cost.",
      effects: [
        {
          type: "dealDamage",
          amount: 7,
          unpreventable: true,
          damageType: "non-clash",
          target: {
            type: "declared",
            index: 0,
            selector: { type: "card", zones: ["clash"], cardTypes: ["clash"] },
          },
          thenIfDefeated: [
            {
              type: "diminish",
              controller: "any",
              target: {
                type: "declared",
                index: 1,
                selector: { type: "player", controller: "any" },
              },
              amount: { type: "eventCardProperty", property: "specificResourceCost" },
            },
          ],
        },
      ],
    },
  ],
});
