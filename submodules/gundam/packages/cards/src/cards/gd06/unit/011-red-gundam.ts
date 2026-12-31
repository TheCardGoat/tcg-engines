import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06RedGundam011: UnitCard = {
  cardNumber: "GD06-011",
  name: "Red Gundam",
  type: "unit",
  color: "blue",
  traits: [],
  id: "GD06-011",
  canonicalId: "GD06-011",
  externalIds: { bandai: "gundam:gd06-011" },
  slug: "red-gundam-gd06-011",
  displayName: "Red Gundam",
  rulesText:
    "【When Linked】All your Units gain<Repair 1> during this turn.\n\r\n(At the end of your turn, this Unit recovers the specified number of HP.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-011",
  printings: [
    {
      id: "GD06-011",
      artId: "GD06-011",
      setCode: "GD06",
      collectorNumber: "GD06-011",
      cardNumber: "GD06-011",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-011.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-011",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-011.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 5,
  cost: 4,
  ap: 4,
  hp: 4,
  linkCondition: "(Newtype) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "【When Linked】All your Units gain<Repair 1> during this turn.\n\r\n(At the end of your turn, this Unit recovers the specified number of HP.)",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["whenLinked"],
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "Repair",
            keywordValue: 1,
            duration: "thisTurn",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: "all",
            },
          },
        },
      ],
      sourceText:
        "【When Linked】All your Units gain <Repair 1> during this turn. (At the end of your turn, this Unit recovers the specified number of HP.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
