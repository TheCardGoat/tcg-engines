import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/weaponry-morphing.generated.ts";
export const WeaponryMorphing = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  ambush: {
    cost: { total: 1, pips: { green: 1 } },
    counterTags: ["counter-attack"],
    effects: [
      {
        type: "attach",
        weapon: { type: "source" },
        host: {
          type: "declared",
          index: 0,
          selector: {
            type: "card",
            planets: ["Synthoria"],
            zones: ["clash"],
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      },
    ],
  },
  conditionalAttachCost: {
    pips: { green: 1 },
    healthLoss: { amount: 1, unlessHost: { type: "card", planets: ["Synthoria"] } },
  },
  abilities: [
    {
      kind: "static",
      text: 'Attached card gets, "Trigger - Defeat: Put a 0/1 green Synthorian Clash token into play".',
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Trigger - Defeat: Create a Synthorian.",
          trigger: { event: "defeated" },
          effects: [
            {
              type: "createTokens",
              token: {
                name: "Synthorian",
                cardType: "clash",
                colors: ["green"],
                attack: 0,
                defense: 1,
              },
              amount: 1,
            },
          ],
        },
      },
    },
  ],
});
