import { ILLICIT_GOODS } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/less-is-more.generated.ts";
import { enemyAccessories } from "../../authoring/nexus.ts";
const reward = {
  type: "conditional",
  condition: {
    type: "cardCount",
    target: enemyAccessories,
    comparison: { operator: "gte", value: 2 },
  },
  then: [{ type: "draw", controller: "friendly", amount: 1 }],
} as const;
export const LessIsMore = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["dragon", "progenitor"] }],
  effects: [],
  modes: [
    {
      label: "Add defense per opposing Accessory",
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "declared",
            index: 0,
            selector: { type: "contenderOrClash", controller: "friendly" },
          },
          defense: {
            type: "count",
            target: {
              type: "playerCards",
              player: {
                type: "declared",
                index: 1,
                selector: { type: "player", controller: "opponent" },
              },
              selector: enemyAccessories,
            },
          },
          duration: "endOfClash",
        },
        reward,
      ],
    },
    {
      label: "Give the defender Goods and add attack",
      effects: [
        { type: "createTokens", token: ILLICIT_GOODS, controller: "opponent", amount: 1 },
        {
          type: "modifyStats",
          target: {
            type: "declared",
            index: 0,
            selector: {
              type: "card",
              controller: "friendly",
              zones: ["contender", "clash"],
              attacking: true,
            },
          },
          attack: { type: "count", target: enemyAccessories },
          duration: "endOfClash",
        },
        reward,
      ],
    },
  ],
});
