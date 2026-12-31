import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/war-s-dominion.generated.ts";
export const WarSDominion = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Each player creates two War Minion tokens.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "createTokens",
          controller: "any",
          amount: 2,
          token: {
            name: "War Minion",
            cardType: "clash",
            colors: ["red"],
            affiliation: "harbinger",
            attack: 1,
            defense: 1,
          },
        },
      ],
    },
    {
      kind: "static",
      text: "Clash tokens get Trigger - Defeat: Deal one damage to your Contender.",
      grantAbility: {
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["clash"],
          controller: "any",
          tokenOnly: true,
        },
        ability: {
          kind: "triggered",
          text: "Trigger - Defeat: Deal one damage to your Contender.",
          trigger: { event: "defeated" },
          effects: [
            {
              type: "dealDamage",
              target: { type: "contender", controller: "friendly" },
              amount: 1,
              damageType: "non-clash",
            },
          ],
        },
      },
    },
  ],
});
