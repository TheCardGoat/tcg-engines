import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06HelmwigeReincar048: UnitCard = {
  cardNumber: "GD06-048",
  name: "Helmwige Reincar",
  type: "unit",
  color: "red",
  traits: ["gjallarhorn"],
  id: "GD06-048",
  canonicalId: "GD06-048",
  externalIds: { bandai: "gundam:gd06-048" },
  slug: "helmwige-reincar-gd06-048",
  displayName: "Helmwige Reincar",
  rulesText:
    "【Deploy】Choose 1 enemy Unit that is Lv.2 or lower. Deal 1 damage to it. If there are 4 or more (Gjallarhorn) cards in your trash, choose 1 enemy Unit instead.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-048",
  printings: [
    {
      id: "GD06-048",
      artId: "GD06-048",
      setCode: "GD06",
      collectorNumber: "GD06-048",
      cardNumber: "GD06-048",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-048.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-048",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-048.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Iron-Blooded Orphans",
  level: 3,
  cost: 2,
  ap: 2,
  hp: 3,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Choose 1 enemy Unit that is Lv.2 or lower. Deal 1 damage to it. If there are 4 or more (Gjallarhorn) cards in your trash, choose 1 enemy Unit instead.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          condition: {
            type: "cardInZone",
            owner: "friendly",
            zone: "trash",
            comparison: "gte",
            count: 4,
            hasTrait: "gjallarhorn",
          },
          thenDirectives: [
            {
              action: {
                action: "dealDamage",
                amount: 1,
                target: { owner: "opponent", cardType: "unit", count: 1 },
              },
            },
          ],
          elseDirectives: [
            {
              action: {
                action: "dealDamage",
                amount: 1,
                target: {
                  owner: "opponent",
                  cardType: "unit",
                  count: 1,
                  attributeFilters: [{ attribute: "level", comparison: "lte", value: 2 }],
                },
              },
            },
          ],
        },
      ],
      sourceText:
        "【Deploy】Choose 1 enemy Unit that is Lv.2 or lower. Deal 1 damage to it. If there are 4 or more (Gjallarhorn) cards in your trash, choose 1 enemy Unit instead.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
