import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st13RedGundam0079010: UnitCard = {
  cardNumber: "ST13-010",
  name: "Red Gundam (0079)",
  type: "unit",
  color: "red",
  traits: ["zeon"],
  id: "ST13-010",
  canonicalId: "ST13-010",
  externalIds: { bandai: "gundam:st13-010" },
  slug: "red-gundam-0079-st13-010",
  displayName: "Red Gundam (0079)",
  rulesText:
    "【Activate･Main】【Once per Turn】Destroy 1 friendly Unit token：This Unit gains <Breach 3> during this turn.\n\n(During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-010",
  printings: [
    {
      id: "ST13-010",
      artId: "ST13-010",
      setCode: "ST13",
      collectorNumber: "ST13-010",
      cardNumber: "ST13-010",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-010.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-010-p1",
      artId: "ST13-010_p1",
      setCode: "ST13",
      collectorNumber: "ST13-010-p1",
      cardNumber: "ST13-010",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-010_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-010",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-010.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 5,
  cost: 4,
  ap: 4,
  hp: 4,
  linkCondition: "(Newtype) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Activate･Main】【Once per Turn】Destroy 1 friendly Unit token：This Unit gains <Breach 3> during this turn.\n\n(During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
  effects: [
    {
      type: "activated",
      activation: { timing: ["activate:main"], restrictions: [{ type: "oncePerTurn" }] },
      cost: {
        destroyUnits: { count: 1, filter: { owner: "friendly", cardType: "unit", isToken: true } },
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "Breach",
            keywordValue: 3,
            duration: "thisTurn",
            target: { owner: "self", cardType: "unit" },
          },
        },
      ],
      sourceText:
        "【Activate·Main】【Once per Turn】Destroy 1 friendly Unit token：This Unit gains <Breach 3> during this turn. (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
