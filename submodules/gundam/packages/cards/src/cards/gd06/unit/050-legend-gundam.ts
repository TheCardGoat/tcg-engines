import type { UnitCard } from "@tcg/gundam-types";

export const gd06LegendGundam050: UnitCard = {
  cardNumber: "GD06-050",
  name: "Legend Gundam",
  type: "unit",
  color: "purple",
  traits: ["zaft", "minerva squad"],
  id: "GD06-050",
  canonicalId: "GD06-050",
  externalIds: { bandai: "gundam:gd06-050" },
  slug: "legend-gundam-gd06-050",
  displayName: "Legend Gundam",
  rulesText:
    "While you have a (ZAFT) Link Unit in play, this card in your trash gets Lv. -3 and cost -3.\n【Deploy】Choose 1 enemy Unit that is Lv.3 or lower. Destroy it. If you deploy this Unit from your trash, choose 1 to 2 enemy Units that are Lv.3 or lower instead.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-050",
  printings: [
    {
      id: "GD06-050",
      artId: "GD06-050",
      setCode: "GD06",
      collectorNumber: "GD06-050",
      cardNumber: "GD06-050",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-050.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-050-p1",
      artId: "GD06-050_p1",
      setCode: "GD06",
      collectorNumber: "GD06-050-p1",
      cardNumber: "GD06-050",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-050_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-050",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-050.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 6,
  cost: 5,
  ap: 4,
  hp: 5,
  linkCondition: "[Rey Za Burrel]",
  battlefieldZones: ["space", "earth"],
  effect:
    "While you have a (ZAFT) Link Unit in play, this card in your trash gets Lv. -3 and cost -3.\n【Deploy】Choose 1 enemy Unit that is Lv.3 or lower. Destroy it. If you deploy this Unit from your trash, choose 1 to 2 enemy Units that are Lv.3 or lower instead.",
  effects: [
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 1,
            hasTrait: "zaft",
            isLinkUnit: true,
          },
        ],
      },
      directives: [
        {
          action: { action: "levelReduction", amount: 3, target: { owner: "self", zone: "trash" } },
        },
        {
          action: { action: "costReduction", amount: 3, target: { owner: "self", zone: "trash" } },
        },
      ],
      sourceText:
        "While you have a (ZAFT) Link Unit in play, this card in your trash gets Lv. -3 and cost -3.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          condition: { type: "deployedFromZone", zone: "trash" },
          thenDirectives: [
            {
              action: {
                action: "destroy",
                target: {
                  owner: "opponent",
                  cardType: "unit",
                  count: { min: 1, max: 2 },
                  attributeFilters: [{ attribute: "level", comparison: "lte", value: 3 }],
                },
              },
            },
          ],
          elseDirectives: [
            {
              action: {
                action: "destroy",
                target: {
                  owner: "opponent",
                  cardType: "unit",
                  count: 1,
                  attributeFilters: [{ attribute: "level", comparison: "lte", value: 3 }],
                },
              },
            },
          ],
        },
      ],
      sourceText:
        "【Deploy】Choose 1 enemy Unit that is Lv.3 or lower. Destroy it. If you deploy this Unit from your trash, choose 1 to 2 enemy Units that are Lv.3 or lower instead.",
    },
  ],
  keywordEffects: [],
  rarity: "legendRare",
};
