import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/anzudak-collateral-damage.generated.ts";

export const AnzudakCollateralDamage = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: Wrath: Deal two to all Clash cards target player controls. Draw after two or more defeats.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "wrath",
          declareTargets: true,
          effects: [
            {
              type: "dealDamage",
              amount: 2,
              damageType: "non-clash",
              target: {
                type: "playerCards",
                player: { type: "player", controller: "any", chosen: true },
                selector: { type: "card", zones: ["clash"], cardTypes: ["clash"] },
              },
              minimumDefeats: 2,
              thenIfDefeated: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
          ],
        },
      ],
    },
  ],
});
