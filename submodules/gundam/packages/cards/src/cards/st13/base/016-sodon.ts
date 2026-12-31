import type { BaseCard } from "@tcg/gundam-types";

export const st13Sodon016: BaseCard = {
  cardNumber: "ST13-016",
  name: "Sodon",
  type: "base",
  color: "green",
  traits: ["zeon", "warship"],
  id: "ST13-016",
  canonicalId: "ST13-016",
  externalIds: { bandai: "gundam:st13-016" },
  slug: "sodon-st13-016",
  displayName: "Sodon",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, deploy 1 [Bit / Funnel]((Long-Range Weapon)･AP2･HP2･This Unit can't be paired with a Pilot or attack) Unit token.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-016",
  printings: [
    {
      id: "ST13-016",
      artId: "ST13-016",
      setCode: "ST13",
      collectorNumber: "ST13-016",
      cardNumber: "ST13-016",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-016.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-016-p1",
      artId: "ST13-016_p1",
      setCode: "ST13",
      collectorNumber: "ST13-016-p1",
      cardNumber: "ST13-016",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-016_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-016",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-016.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 2,
  cost: 1,
  hp: 5,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, deploy 1 [Bit / Funnel]((Long-Range Weapon)･AP2･HP2･This Unit can't be paired with a Pilot or attack) Unit token.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "deploySelf",
          },
        },
      ],
      sourceText: "【Burst】Deploy this card.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          action: {
            action: "addShieldToHand",
            count: 1,
          },
        },
        {
          action: {
            action: "deployToken",
            token: {
              name: "Bit / Funnel",
              printedCardNumber: "T-029",
              traits: ["long-range weapon"],
              ap: 2,
              hp: 2,
              restrictions: ["cannotAttack", "cannotPairPilot"],
              deployState: "active",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Add 1 of your Shields to your hand. Then, deploy 1 [Bit / Funnel]((Long-Range Weapon)·AP2·HP2·This Unit can't be paired with a Pilot or attack) Unit token.",
    },
  ],
  keywordEffects: [],
  rarity: "common",
};
