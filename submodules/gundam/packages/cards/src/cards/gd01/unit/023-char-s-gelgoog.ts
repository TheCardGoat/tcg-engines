import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd01CharSGelgoog023: UnitCard = {
  cardNumber: "GD01-023",
  name: "Char's Gelgoog",
  type: "unit",
  battlefieldZones: ["space", "earth"],
  color: "green",
  traits: ["zeon"],
  id: "GD01-023",
  canonicalId: "GD01-023",
  externalIds: { bandai: "gundam:gd01-023" },
  slug: "char-s-gelgoog/gd01-023",
  displayName: "Char's Gelgoog",
  set: { code: "GD01", name: "Newtype Rising [GD01]", packageId: "616101" },
  printNumber: "GD01-023",
  printings: [
    {
      id: "GD01-023",
      artId: "GD01-023",
      setCode: "GD01",
      collectorNumber: "GD01-023",
      cardNumber: "GD01-023",
      set: {
        code: "GD01",
        name: "Newtype Rising [GD01]",
        packageId: "616101",
      },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd01/GD01-023.webp",
      productName: "Newtype Rising [GD01]",
    },
    {
      id: "GD01-023_p1",
      artId: "GD01-023_p1",
      setCode: "GD01",
      collectorNumber: "GD01-023_p1",
      cardNumber: "GD01-023",
      set: {
        code: "GD01",
        name: "Newtype Rising [GD01]",
        packageId: "616101",
      },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd01/GD01-023_p1.webp",
      productName: "Newtype Rising [GD01]",
    },
    {
      id: "GD01-023_p2",
      artId: "GD01-023_p2",
      setCode: "GD01",
      collectorNumber: "GD01-023_p2",
      cardNumber: "GD01-023",
      set: { code: "GD01", name: "Official Card Case Set 02", packageId: "616901" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD01-023_p2.webp?261016",
      productName: "Official Card Case Set 02",
    },
  ],
  reprints: ["GD01-023", "GD01-023_p1", "GD01-023_p2"],
  selectedPrintingId: "GD01-023",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd01/GD01-023.webp",
  legality: "legal",
  level: 4,
  cost: 4,
  ap: 4,
  hp: 3,
  linkCondition: "[Char Aznable]",
  effect:
    "【Activate･Main】Discard 1 (Zeon)/(Neo Zeon) Unit card：If a Pilot is not paired with this Unit, choose 1 (Newtype) Pilot card that is Lv.3 or lower from your trash. Pair it with this Unit.",
  effects: [
    {
      type: "activated",
      activation: {
        timing: ["activate:main"],
        conditions: [{ type: "selfIsUnpaired" }],
      },
      cost: {
        discardCount: 1,
        discardFilter: {
          owner: "friendly",
          zone: "hand",
          cardType: "unit",
          count: 1,
          attributeFilters: [
            {
              attribute: "or",
              filters: [
                { attribute: "trait", comparison: "includes", value: "zeon" },
                { attribute: "trait", comparison: "includes", value: "neo zeon" },
              ],
            },
          ],
        },
      },
      directives: [
        {
          action: {
            action: "pairPilot",
            target: {
              owner: "friendly",
              cardType: "pilot",
              zone: "trash",
              count: 1,
              attributeFilters: [
                { attribute: "trait", comparison: "includes", value: "newtype" },
                { attribute: "level", comparison: "lte", value: 3 },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Activate·Main】Discard 1 (Zeon)/(Neo Zeon) Unit card：If a Pilot is not paired with this Unit, choose 1 (Newtype) Pilot card that is Lv.3 or lower from your trash. Pair it with this Unit.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
