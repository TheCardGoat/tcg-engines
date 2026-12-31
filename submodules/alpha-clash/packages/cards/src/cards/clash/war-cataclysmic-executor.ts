import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-cataclysmic-executor.generated.ts";

export const WarCataclysmicExecutor = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "War Minions deal damage when defeated.",
      grantAbility: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          tokenOnly: true,
          exactNames: ["War Minion"],
        },
        ability: {
          kind: "triggered",
          trigger: { event: "defeated" },
          text: "Deal one to target Clash, then one to another target Clash if the first was defeated.",
          effects: [
            {
              type: "bindTarget",
              binding: "first",
              target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
            },
            {
              type: "dealDamage",
              amount: 1,
              target: { type: "bound", binding: "first" },
              damageType: "non-clash",
              thenIfDefeated: [
                {
                  type: "dealDamage",
                  amount: 1,
                  target: {
                    type: "card",
                    zones: ["clash"],
                    cardTypes: ["clash"],
                    excludeBinding: "first",
                    chosen: true,
                  },
                  damageType: "non-clash",
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
