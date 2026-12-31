import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/modern-bardaga.generated.ts";

export const ModernBardaga = defineCard(acPrintedCard, {
  deckRestrictions: [{ planets: ["Bardaga", "Zenith Prime"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Target Clash card gets +1/+0. If your Contender is a Harbinger, create two War Minions.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "effectGroup",
          effects: [
            {
              type: "modifyStats",
              target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
              attack: 1,
              defense: 0,
              duration: "endOfTurn",
            },
            {
              type: "conditional",
              condition: {
                type: "contenderHasSymbol",
                controller: "friendly",
                symbol: "harbinger",
              },
              then: [
                {
                  type: "createTokens",
                  amount: 2,
                  token: {
                    cardType: "clash",
                    name: "War Minion",
                    colors: ["red"],
                    affiliation: "harbinger",
                    attack: 1,
                    defense: 1,
                  },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "War Minion Clash tokens get +0/+1.",
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          tokenOnly: true,
          exactNames: ["War Minion"],
        },
        defense: 1,
      },
    },
  ],
});
