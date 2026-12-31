import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const st14BlazingMobileSuitRider014: CommandCard = {
  cardNumber: "ST14-014",
  name: "Blazing Mobile Suit Rider",
  type: "command",
  color: "white",
  traits: ["vulture", "newtype"],
  id: "ST14-014",
  canonicalId: "ST14-014",
  externalIds: { bandai: "gundam:st14-014" },
  slug: "blazing-mobile-suit-rider-st14-014",
  displayName: "Blazing Mobile Suit Rider",
  rulesText:
    "【Main】/【Action】Choose 1 enemy Unit that is Lv.5 or lower. It gets AP-3 during this turn. If there are 4 or more Command cards in your trash, choose 1 enemy Unit instead.\n\n(This card that is being activated is not counted.)\n【Pilot】[Garrod Ran & Tiffa Adill]",
  set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
  printNumber: "ST14-014",
  printings: [
    {
      id: "ST14-014",
      artId: "ST14-014",
      setCode: "ST14",
      collectorNumber: "ST14-014",
      cardNumber: "ST14-014",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-014.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
    {
      id: "ST14-014-p1",
      artId: "ST14-014_p1",
      setCode: "ST14",
      collectorNumber: "ST14-014-p1",
      cardNumber: "ST14-014",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-014_p1.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
  ],
  selectedPrintingId: "ST14-014",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-014.webp?261016",
  legality: "legal",
  sourceTitle: "After War Gundam X",
  level: 5,
  cost: 1,
  pilotName: "Garrod Ran & Tiffa Adill",
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Main】/【Action】Choose 1 enemy Unit that is Lv.5 or lower. It gets AP-3 during this turn. If there are 4 or more Command cards in your trash, choose 1 enemy Unit instead.\n\n(This card that is being activated is not counted.)\n【Pilot】[Garrod Ran & Tiffa Adill]",
  effects: [
    {
      type: "command",
      activation: { timing: ["main", "action"] },
      directives: [
        {
          condition: {
            type: "cardInZone",
            owner: "friendly",
            zone: "trash",
            cardType: "command",
            comparison: "gte",
            count: 4,
          },
          thenDirectives: [
            {
              action: {
                action: "statModifier",
                stat: "ap",
                amount: -3,
                duration: "thisTurn",
                target: { owner: "opponent", cardType: "unit", count: 1 },
              },
            },
          ],
          elseDirectives: [
            {
              action: {
                action: "statModifier",
                stat: "ap",
                amount: -3,
                duration: "thisTurn",
                target: {
                  owner: "opponent",
                  cardType: "unit",
                  count: 1,
                  attributeFilters: [{ attribute: "level", comparison: "lte", value: 5 }],
                },
              },
            },
          ],
        },
      ],
      sourceText:
        "【Main】/【Action】Choose 1 enemy Unit that is Lv.5 or lower. It gets AP-3 during this turn. If there are 4 or more Command cards in your trash, choose 1 enemy Unit instead. (This card that is being activated is not counted.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
