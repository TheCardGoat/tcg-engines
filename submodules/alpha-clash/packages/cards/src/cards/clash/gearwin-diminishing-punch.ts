import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gearwin-diminishing-punch.generated.ts";

export const GearwinDiminishingPunch = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["rogue"] }],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "dealtClashDamageToContender" },
      text: "Trigger - Challenge: Target player diminishes up to five cards based on damage to target Contender.",
      effects: [
        {
          type: "bindTarget",
          binding: "damaged",
          target: {
            type: "declared",
            index: 1,
            selector: { type: "contender", controller: "any" },
          },
        },
        {
          type: "diminish",
          target: { type: "declared", index: 0, selector: { type: "player", controller: "any" } },
          controller: "any",
          amount: { type: "eventAmount", ifEventCard: "damaged", max: 5 },
        },
      ],
    },
  ],
});
