import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/favorable-outcome.generated.ts";
export const FavorableOutcome = defineCard(acPrintedCard, {
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "any",
        chosen: true,
      },
      amount: 2,
      damageType: "non-clash",
      thenIfDefeated: [
        {
          type: "createTokens",
          controller: "friendly",
          amount: 1,
          cannotAttackThisTurn: true,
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
  ],
});
