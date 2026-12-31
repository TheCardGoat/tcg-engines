import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GundamSandrockCustomEw067: UnitCard = {
  cardNumber: "GD06-067",
  name: "Gundam Sandrock Custom (EW)",
  type: "unit",
  color: "white",
  traits: ["g team"],
  id: "GD06-067",
  canonicalId: "GD06-067",
  externalIds: { bandai: "gundam:gd06-067" },
  slug: "gundam-sandrock-custom-ew-gd06-067",
  displayName: "Gundam Sandrock Custom (EW)",
  rulesText:
    "<Blocker> (Rest this Unit to change the attack target to it.)\n【When Paired･Lv.4 or Higher Pilot】Choose 1 rested enemy Unit with 3 or less HP. It won't be set as active during the start phase of your opponent's next turn.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-067",
  printings: [
    {
      id: "GD06-067",
      artId: "GD06-067",
      setCode: "GD06",
      collectorNumber: "GD06-067",
      cardNumber: "GD06-067",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-067.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-067",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-067.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing: Endless Waltz",
  level: 5,
  cost: 4,
  ap: 3,
  hp: 5,
  linkCondition: "[Quatre Raberba Winner]",
  battlefieldZones: ["space", "earth"],
  effect:
    "<Blocker> (Rest this Unit to change the attack target to it.)\n【When Paired･Lv.4 or Higher Pilot】Choose 1 rested enemy Unit with 3 or less HP. It won't be set as active during the start phase of your opponent's next turn.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["whenPaired"],
        qualification: {
          attribute: "level",
          comparison: "gte",
          value: 4,
        },
      },
      directives: [
        {
          action: {
            action: "preventActive",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              state: "rested",
              attributeFilters: [
                {
                  attribute: "hp",
                  comparison: "lte",
                  value: 3,
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【When Paired·Lv.4 or Higher Pilot】Choose 1 rested enemy Unit with 3 or less HP. It won't be set as active during the start phase of your opponent's next turn.",
    },
  ] as CardEffect[],
  keywordEffects: [{ keyword: "Blocker" }],
  rarity: "rare",
};
