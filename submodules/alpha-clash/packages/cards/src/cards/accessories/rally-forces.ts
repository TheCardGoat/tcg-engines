import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/rally-forces.generated.ts";

export const RallyForces = defineCard(acPrintedCard, {
  effects: [
    {
      type: "createTokens",
      controller: "friendly",
      // A two-player Alpha Clash match has one opponent.
      amount: 1,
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
});
