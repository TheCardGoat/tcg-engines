import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st07GundamExia001: UnitCard = {
  cardNumber: "ST07-001",
  name: "Gundam Exia",
  type: "unit",
  color: "purple",
  traits: ["cb", "gn drive"],
  id: "ST07-001",
  canonicalId: "ST07-001",
  externalIds: { bandai: "gundam:st07-001" },
  slug: "gundam-exia/st07-001",
  displayName: "Gundam Exia",
  set: { code: "ST07", name: "Celestial Drive [ST07]", packageId: "616007" },
  printNumber: "ST07-001",
  printings: [
    {
      id: "ST07-001",
      artId: "ST07-001",
      setCode: "ST07",
      collectorNumber: "ST07-001",
      cardNumber: "ST07-001",
      set: {
        code: "ST07",
        name: "Celestial Drive [ST07]",
        packageId: "616007",
      },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/st07/ST07-001.webp",
      productName: "Celestial Drive [ST07]",
    },
    {
      id: "ST07-001_p1",
      artId: "ST07-001_p1",
      setCode: "ST07",
      collectorNumber: "ST07-001_p1",
      cardNumber: "ST07-001",
      set: {
        code: "ST07",
        name: "Celestial Drive [ST07] Bonus Pack",
        packageId: "616007",
      },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/st07/ST07-001_p1.webp",
      productName: "Celestial Drive [ST07] Bonus Pack",
    },
    {
      id: "ST07-001_p2",
      artId: "ST07-001_p2",
      setCode: "PB03",
      collectorNumber: "ST07-001_p2",
      cardNumber: "ST07-001",
      set: {
        code: "PB03",
        name: "GUNDAM CARD GAME 1st Anniversary Set [PB03]",
        packageId: "616901",
      },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST07-001_p2.webp?261016",
      productName: "GUNDAM CARD GAME 1st Anniversary Set [PB03]",
    },
  ],
  reprints: ["ST07-001", "ST07-001_p1", "ST07-001_p2"],
  selectedPrintingId: "ST07-001",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/st07/ST07-001.webp",
  legality: "legal",
  level: 5,
  cost: 4,
  ap: 4,
  hp: 4,
  linkCondition: "[Setsuna F. Seiei]",
  effect:
    "At the end of your turn, if there are 7 or more (CB) cards in your trash, choose 1 of your Resources. Set it as active.\n【When Paired】Place the top 2 cards of your deck into your trash. If you place a (CB) card with this effect, draw 1.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["endOfTurn"],
        conditions: [
          {
            type: "cardInZone",
            owner: "friendly",
            zone: "trash",
            comparison: "gte",
            count: 7,
            hasTrait: "cb",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "setActive",
            target: {
              owner: "friendly",
              zone: "resourceArea",
              count: 1,
            },
          },
        },
      ],
      sourceText:
        "At the end of your turn, if there are 7 or more (CB) cards in your trash, choose 1 of your Resources. Set it as active.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["whenPaired"],
      },
      directives: [
        {
          action: {
            action: "millDeckThenDrawIfTrait",
            count: 2,
            trait: "cb",
            drawCount: 1,
          },
        },
      ],
      sourceText:
        "【When Paired】Place the top 2 cards of your deck into your trash. If you place a (CB) card with this effect, draw 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
