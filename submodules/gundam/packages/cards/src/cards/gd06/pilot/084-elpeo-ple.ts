import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06ElpeoPle084: PilotCard = {
  cardNumber: "GD06-084",
  name: "Elpeo Ple",
  type: "pilot",
  color: "green",
  traits: ["neo zeon", "newtype"],
  id: "GD06-084",
  canonicalId: "GD06-084",
  externalIds: { bandai: "gundam:gd06-084" },
  slug: "elpeo-ple-gd06-084",
  displayName: "Elpeo Ple",
  rulesText:
    "【Burst】Add this card to your hand.\n【When Paired】During this turn, this Unit gains the same number of<Breach 1> as the number of (Neo Zeon)/(Long-Range Weapon) Units you have in play.\n\r\n(During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-084",
  printings: [
    {
      id: "GD06-084",
      artId: "GD06-084",
      setCode: "GD06",
      collectorNumber: "GD06-084",
      cardNumber: "GD06-084",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-084.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-084-p1",
      artId: "GD06-084_p1",
      setCode: "GD06",
      collectorNumber: "GD06-084-p1",
      cardNumber: "GD06-084",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-084_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-084-p2",
      artId: "GD06-084_p2",
      setCode: "GD06",
      collectorNumber: "GD06-084-p2",
      cardNumber: "GD06-084",
      set: { code: "GD06", name: "Promotion card", packageId: "616901" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-084_p2.webp?261016",
      productName:
        "Booster Pack Stardust Trails [GD06] Release Event Commemorative Items for Participants",
    },
  ],
  selectedPrintingId: "GD06-084",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-084.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 3,
  cost: 1,
  apBonus: 2,
  hpBonus: 0,
  effect:
    "【Burst】Add this card to your hand.\n【When Paired】During this turn, this Unit gains the same number of<Breach 1> as the number of (Neo Zeon)/(Long-Range Weapon) Units you have in play.\n\r\n(During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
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
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "Breach",
            keywordValue: 1,
            target: {
              owner: "self",
              cardType: "unit",
            },
            countFilter: {
              owner: "friendly",
              cardType: "unit",
              attributeFilters: [
                {
                  attribute: "or",
                  filters: [
                    {
                      attribute: "trait",
                      comparison: "includes",
                      value: "neo zeon",
                    },
                    {
                      attribute: "trait",
                      comparison: "includes",
                      value: "long-range weapon",
                    },
                  ],
                },
              ],
            },
            duration: "thisTurn",
          },
        },
      ],
      sourceText:
        "【When Paired】During this turn, this Unit gains the same number of <Breach 1> as the number of (Neo Zeon)/(Long-Range Weapon) Units you have in play. (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
