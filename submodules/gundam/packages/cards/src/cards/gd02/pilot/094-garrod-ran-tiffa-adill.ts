import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd02GarrodRanTiffaAdill094: PilotCard = {
  cardNumber: "GD02-094",
  name: "Garrod Ran & Tiffa Adill",
  type: "pilot",
  color: "purple",
  traits: ["vulture", "newtype"],
  id: "GD02-094",
  canonicalId: "GD02-094",
  externalIds: { bandai: "gundam:gd02-094" },
  slug: "garrod-ran-and-tiffa-adill/gd02-094",
  displayName: "Garrod Ran & Tiffa Adill",
  set: { code: "GD02", name: "Dual Impact [GD02]", packageId: "616102" },
  printNumber: "GD02-094",
  printings: [
    {
      id: "GD02-094",
      artId: "GD02-094",
      setCode: "GD02",
      collectorNumber: "GD02-094",
      cardNumber: "GD02-094",
      set: {
        code: "GD02",
        name: "Dual Impact [GD02]",
        packageId: "616102",
      },
      rarity: "rare",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd02/GD02-094.webp",
      productName: "Dual Impact [GD02]",
    },
    {
      id: "GD02-094_p1",
      artId: "GD02-094_p1",
      setCode: "GD02",
      collectorNumber: "GD02-094_p1",
      cardNumber: "GD02-094",
      set: {
        code: "GD02",
        name: "Dual Impact [GD02]",
        packageId: "616102",
      },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd02/GD02-094_p1.webp",
      productName: "Dual Impact [GD02]",
    },
    {
      id: "GD02-094_p2",
      artId: "GD02-094_p2",
      setCode: "PB04",
      collectorNumber: "GD02-094_p2",
      cardNumber: "GD02-094",
      set: {
        code: "PB04",
        name: "Premium Accessory Set -After War Gundam X- [PB04]",
        packageId: "616901",
      },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD02-094_p2.webp?261016",
      productName: "Premium Accessory Set -After War Gundam X- [PB04]",
    },
  ],
  reprints: ["GD02-094", "GD02-094_p1", "GD02-094_p2"],
  selectedPrintingId: "GD02-094",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd02/GD02-094.webp",
  legality: "legal",
  level: 4,
  cost: 1,
  apBonus: 1,
  hpBonus: 2,
  effect:
    "【Burst】Add this card to your hand.<br>【When Paired】You may discard 1. If you do, look at the top 3 cards of your deck. You may reveal 1 (Vulture) Unit card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.<br>",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "addSelfToHand",
          },
        },
      ],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["whenPaired"],
        conditions: [
          {
            type: "cardInZone",
            owner: "friendly",
            zone: "deck",
            comparison: "gte",
            count: 1,
          },
        ],
      },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: {
              action: "discard",
              count: 1,
            },
            followUp: {
              type: "triggered",
              activation: { timing: [] },
              directives: [
                {
                  action: {
                    action: "lookAtTopDeck",
                    count: 3,
                    return: "chooseTop",
                    tutorFilter: {
                      owner: "friendly",
                      count: 1,
                      cardType: "unit",
                      attributeFilters: [
                        { attribute: "trait", comparison: "includes", value: "vulture" },
                      ],
                    },
                    randomizeRemainingToBottom: true,
                  },
                },
              ],
              sourceText:
                "Look at the top 3 cards of your deck. You may reveal 1 (Vulture) Unit card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
            },
          },
          optional: true,
        },
      ],
      sourceText:
        "【When Paired】You may discard 1. If you do, look at the top 3 cards of your deck. You may reveal 1 (Vulture) Unit card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
