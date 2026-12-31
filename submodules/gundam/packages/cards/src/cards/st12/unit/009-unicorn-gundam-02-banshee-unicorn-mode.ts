import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st12UnicornGundam02BansheeUnicornMode009: UnitCard = {
  cardNumber: "ST12-009",
  name: "Unicorn Gundam 02 Banshee (Unicorn Mode)",
  type: "unit",
  color: "purple",
  traits: ["earth federation"],
  id: "ST12-009",
  canonicalId: "ST12-009",
  externalIds: { bandai: "gundam:st12-009" },
  slug: "unicorn-gundam-02-banshee-unicorn-mode-st12-009",
  displayName: "Unicorn Gundam 02 Banshee (Unicorn Mode)",
  rulesText:
    "【Destroyed】If there is a player with 3 or less Shields, choose 1 Unit card that is Lv.6 or higher from your trash. Add it to your hand. If you do, discard 1.",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-009",
  printings: [
    {
      id: "ST12-009",
      artId: "ST12-009",
      setCode: "ST12",
      collectorNumber: "ST12-009",
      cardNumber: "ST12-009",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-009.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-009-p1",
      artId: "ST12-009_p1",
      setCode: "ST12",
      collectorNumber: "ST12-009-p1",
      cardNumber: "ST12-009",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-009_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-009-p2",
      artId: "ST12-009_p2",
      setCode: "ST12",
      collectorNumber: "ST12-009-p2",
      cardNumber: "ST12-009",
      set: { code: "ST12", name: "Promotion card", packageId: "616901" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-009_p2.webp?261016",
      productName: "Events",
    },
  ],
  selectedPrintingId: "ST12-009",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-009.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Unicorn",
  level: 4,
  cost: 3,
  ap: 3,
  hp: 4,
  linkCondition: "[Marida Cruz]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Destroyed】If there is a player with 3 or less Shields, choose 1 Unit card that is Lv.6 or higher from your trash. Add it to your hand. If you do, discard 1.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["destroyed"],
        conditions: [
          {
            type: "or",
            conditions: [
              { type: "shieldCount", owner: "friendly", comparison: "lte", count: 3 },
              { type: "shieldCount", owner: "opponent", comparison: "lte", count: 3 },
            ],
          },
        ],
      },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: {
              action: "addFromTrash",
              target: {
                owner: "friendly",
                cardType: "unit",
                count: 1,
                attributeFilters: [{ attribute: "level", comparison: "gte", value: 6 }],
                zone: "trash",
              },
            },
            followUp: {
              type: "triggered",
              activation: {},
              directives: [{ action: { action: "discard", count: 1 } }],
              sourceText: "Then, discard 1.",
            },
          },
        },
      ],
      sourceText:
        "【Destroyed】If there is a player with 3 or less Shields, choose 1 Unit card that is Lv.6 or higher from your trash. Add it to your hand. If you do, discard 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
