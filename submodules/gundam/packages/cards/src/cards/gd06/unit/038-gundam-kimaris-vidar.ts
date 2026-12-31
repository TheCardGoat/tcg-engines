import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GundamKimarisVidar038: UnitCard = {
  cardNumber: "GD06-038",
  name: "Gundam Kimaris Vidar",
  type: "unit",
  color: "red",
  traits: ["gjallarhorn", "gundam frame"],
  id: "GD06-038",
  canonicalId: "GD06-038",
  externalIds: { bandai: "gundam:gd06-038" },
  slug: "gundam-kimaris-vidar-gd06-038",
  displayName: "Gundam Kimaris Vidar",
  rulesText:
    "<Breach 3> (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)\n【When Paired】Choose 1 enemy Unit with the highest Lv. Deal 3 damage to it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-038",
  printings: [
    {
      id: "GD06-038",
      artId: "GD06-038",
      setCode: "GD06",
      collectorNumber: "GD06-038",
      cardNumber: "GD06-038",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-038.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-038-p1",
      artId: "GD06-038_p1",
      setCode: "GD06",
      collectorNumber: "GD06-038-p1",
      cardNumber: "GD06-038",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-038_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-038",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-038.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Iron-Blooded Orphans",
  level: 7,
  cost: 6,
  ap: 5,
  hp: 5,
  linkCondition: "[Gaelio Bauduin]",
  battlefieldZones: ["space", "earth"],
  effect:
    "<Breach 3> (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)\n【When Paired】Choose 1 enemy Unit with the highest Lv. Deal 3 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["whenPaired"],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 3,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              highest: "level",
            },
          },
        },
      ],
      sourceText: "【When Paired】Choose 1 enemy Unit with the highest Lv. Deal 3 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [{ keyword: "Breach", value: 3 }],
  rarity: "rare",
};
