import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06Wad078: UnitCard = {
  cardNumber: "GD06-078",
  name: "WaD",
  type: "unit",
  color: "white",
  traits: ["dianna counter"],
  id: "GD06-078",
  canonicalId: "GD06-078",
  externalIds: { bandai: "gundam:gd06-078" },
  slug: "wad-gd06-078",
  displayName: "WaD",
  rulesText:
    "【Activate･Main】③, rest this Unit：If you have another (Dianna Counter) Unit in play, choose 1 enemy Unit that is Lv.4 or lower. Rest it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-078",
  printings: [
    {
      id: "GD06-078",
      artId: "GD06-078",
      setCode: "GD06",
      collectorNumber: "GD06-078",
      cardNumber: "GD06-078",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-078.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-078",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-078.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 1,
  cost: 1,
  ap: 1,
  hp: 1,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Activate･Main】③, rest this Unit：If you have another (Dianna Counter) Unit in play, choose 1 enemy Unit that is Lv.4 or lower. Rest it.",
  effects: [
    {
      type: "activated",
      activation: {
        timing: ["activate:main"],
      },
      cost: {
        payResources: 3,
        restTarget: {
          owner: "self",
          cardType: "unit",
          state: "active",
        },
      },
      directives: [
        {
          condition: {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 1,
            excludeSelf: true,
            hasTrait: "dianna counter",
          },
          thenDirectives: [
            {
              action: {
                action: "rest",
                target: {
                  owner: "opponent",
                  cardType: "unit",
                  count: 1,
                  attributeFilters: [
                    {
                      attribute: "level",
                      comparison: "lte",
                      value: 4,
                    },
                  ],
                },
              },
            },
          ],
        },
      ],
      sourceText:
        "【Activate·Main】③, rest this Unit：If you have another (Dianna Counter) Unit in play, choose 1 enemy Unit that is Lv.4 or lower. Rest it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
