import type { UnitCard } from "@tcg/gundam-types";

export const st13Elmeth002: UnitCard = {
  cardNumber: "ST13-002",
  name: "Elmeth",
  type: "unit",
  color: "green",
  traits: ["zeon"],
  id: "ST13-002",
  canonicalId: "ST13-002",
  externalIds: { bandai: "gundam:st13-002" },
  slug: "elmeth-st13-002",
  displayName: "Elmeth",
  rulesText:
    "【Deploy】Deploy 1 [Bit / Funnel]((Long-Range Weapon)･AP2･HP2･This Unit can't be paired with a Pilot or attack) Unit token.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-002",
  printings: [
    {
      id: "ST13-002",
      artId: "ST13-002",
      setCode: "ST13",
      collectorNumber: "ST13-002",
      cardNumber: "ST13-002",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-002.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-002-p1",
      artId: "ST13-002_p1",
      setCode: "ST13",
      collectorNumber: "ST13-002-p1",
      cardNumber: "ST13-002",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-002_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-002",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-002.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam",
  level: 4,
  cost: 3,
  ap: 3,
  hp: 3,
  linkCondition: "[Lalah Sune]",
  battlefieldZones: ["space"],
  effect:
    "【Deploy】Deploy 1 [Bit / Funnel]((Long-Range Weapon)･AP2･HP2･This Unit can't be paired with a Pilot or attack) Unit token.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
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
        "【Deploy】Deploy 1 [Bit / Funnel]((Long-Range Weapon)·AP2·HP2·This Unit can't be paired with a Pilot or attack) Unit token.",
    },
  ],
  keywordEffects: [],
  rarity: "common",
};
