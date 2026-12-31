import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd04GundamDx049: UnitCard = {
  cardNumber: "GD04-049",
  name: "Gundam DX",
  type: "unit",
  color: "purple",
  traits: ["vulture"],
  id: "GD04-049",
  canonicalId: "GD04-049",
  externalIds: { bandai: "gundam:gd04-049" },
  slug: "gundam-dx/gd04-049",
  displayName: "Gundam DX",
  set: { code: "GD04", name: "Phantom Aria [GD04]", packageId: "616104" },
  printNumber: "GD04-049",
  printings: [
    {
      id: "GD04-049",
      artId: "GD04-049",
      setCode: "GD04",
      collectorNumber: "GD04-049",
      cardNumber: "GD04-049",
      set: {
        code: "GD04",
        name: "Phantom Aria [GD04]",
        packageId: "616104",
      },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-049.webp",
      productName: "Phantom Aria [GD04]",
    },
    {
      id: "GD04-049_p1",
      artId: "GD04-049_p1",
      setCode: "GD04",
      collectorNumber: "GD04-049_p1",
      cardNumber: "GD04-049",
      set: {
        code: "GD04",
        name: "Phantom Aria [GD04]",
        packageId: "616104",
      },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-049_p1.webp",
      productName: "Phantom Aria [GD04]",
    },
    {
      id: "GD04-049_p2",
      artId: "GD04-049_p2",
      setCode: "PB04",
      collectorNumber: "GD04-049_p2",
      cardNumber: "GD04-049",
      set: {
        code: "PB04",
        name: "Premium Accessory Set -After War Gundam X- [PB04]",
        packageId: "616901",
      },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD04-049_p2.webp?261016",
      productName: "Premium Accessory Set -After War Gundam X- [PB04]",
    },
  ],
  reprints: ["GD04-049", "GD04-049_p1", "GD04-049_p2"],
  selectedPrintingId: "GD04-049",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-049.webp",
  legality: "legal",
  level: 8,
  cost: 7,
  ap: 6,
  hp: 6,
  linkCondition: "[Garrod Ran]",
  effect:
    "<Suppression> (Damage to Shields by an attack is dealt to the first 2 cards simultaneously.)\n【During Pair】【Attack】If you are attacking the enemy player, you may choose 7 (Vulture) cards from your trash. Exile them from the game. If you do, choose 1 enemy Unit/Base that is Lv.8 or lower. Destroy it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
        conditions: [
          { type: "duringPair" },
          { type: "isAttackingPlayer" },
          {
            type: "or",
            conditions: [
              {
                type: "cardInZone",
                owner: "opponent",
                zone: "battleArea",
                cardType: "unit",
                comparison: "gte",
                count: 1,
                attributeFilters: [{ attribute: "level", comparison: "lte", value: 8 }],
              },
              {
                type: "cardInZone",
                owner: "opponent",
                zone: "baseSection",
                cardType: "base",
                comparison: "gte",
                count: 1,
                attributeFilters: [{ attribute: "level", comparison: "lte", value: 8 }],
              },
            ],
          },
        ],
      },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: {
              action: "exile",
              target: {
                owner: "friendly",
                zone: "trash",
                count: 7,
                attributeFilters: [
                  { attribute: "trait", comparison: "includes", value: "vulture" },
                ],
              },
            },
            followUp: {
              type: "triggered",
              activation: { timing: [] },
              directives: [
                {
                  action: {
                    action: "destroy",
                    target: {
                      owner: "opponent",
                      cardType: ["unit", "base"],
                      attributeFilters: [
                        {
                          attribute: "level",
                          comparison: "lte",
                          value: 8,
                        },
                      ],
                      count: 1,
                    },
                  },
                },
              ],
              sourceText: "If you do, choose 1 enemy Unit/Base that is Lv.8 or lower. Destroy it.",
            },
          },
          optional: true,
        },
      ],
      sourceText:
        "【During Pair】【Attack】If you are attacking the enemy player, you may choose 7 (Vulture) cards from your trash. Exile them from the game. If you do, choose 1 enemy Unit/Base that is Lv.8 or lower. Destroy it.",
    },
  ] as CardEffect[],
  keywordEffects: [{ keyword: "Suppression" }],
  rarity: "legendRare",
};
