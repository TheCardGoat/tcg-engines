import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st12UnicornGundam02BansheeDestroyMode006: UnitCard = {
  cardNumber: "ST12-006",
  name: "Unicorn Gundam 02 Banshee (Destroy Mode)",
  type: "unit",
  color: "purple",
  traits: ["earth federation"],
  id: "ST12-006",
  canonicalId: "ST12-006",
  externalIds: { bandai: "gundam:st12-006" },
  slug: "unicorn-gundam-02-banshee-destroy-mode-st12-006",
  displayName: "Unicorn Gundam 02 Banshee (Destroy Mode)",
  rulesText:
    "【During Pair】【Activate･Main】Exile 4 cards in your trash from the game：This Unit gains <First Strike> during this turn.\n\n(While this Unit is attacking, it deals damage before the enemy Unit.)\n【Activate･Action】Exile 4 cards in your trash from the game：This Unit gains <Suppression> during this battle.\n\n(Damage to Shields by an attack is dealt to the first 2 cards simultaneously.)",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-006",
  printings: [
    {
      id: "ST12-006",
      artId: "ST12-006",
      setCode: "ST12",
      collectorNumber: "ST12-006",
      cardNumber: "ST12-006",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-006.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-006-p1",
      artId: "ST12-006_p1",
      setCode: "ST12",
      collectorNumber: "ST12-006-p1",
      cardNumber: "ST12-006",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-006_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
  ],
  selectedPrintingId: "ST12-006",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-006.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Unicorn",
  level: 6,
  cost: 5,
  ap: 5,
  hp: 4,
  linkCondition: "[Marida Cruz]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【During Pair】【Activate･Main】Exile 4 cards in your trash from the game：This Unit gains <First Strike> during this turn.\n\n(While this Unit is attacking, it deals damage before the enemy Unit.)\n【Activate･Action】Exile 4 cards in your trash from the game：This Unit gains <Suppression> during this battle.\n\n(Damage to Shields by an attack is dealt to the first 2 cards simultaneously.)",
  effects: [
    {
      type: "activated",
      activation: {
        timing: ["activate:main"],
        conditions: [
          {
            type: "duringPair",
          },
        ],
      },
      cost: {
        exileFromTrash: {
          owner: "friendly",
          zone: "trash",
          count: 4,
        },
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "FirstStrike",
            duration: "thisTurn",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText:
        "【During Pair】【Activate·Main】Exile 4 cards in your trash from the game：This Unit gains <First Strike> during this turn. (While this Unit is attacking, it deals damage before the enemy Unit.)",
    },
    {
      type: "activated",
      activation: {
        timing: ["activate:action"],
      },
      cost: {
        exileFromTrash: {
          owner: "friendly",
          zone: "trash",
          count: 4,
        },
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "Suppression",
            duration: "thisBattle",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText:
        "【Activate·Action】Exile 4 cards in your trash from the game：This Unit gains <Suppression> during this battle. (Damage to Shields by an attack is dealt to the first 2 cards simultaneously.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
