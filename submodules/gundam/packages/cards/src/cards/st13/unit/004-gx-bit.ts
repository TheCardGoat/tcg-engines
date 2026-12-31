import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st13GxBit004: UnitCard = {
  cardNumber: "ST13-004",
  name: "GX-Bit",
  type: "unit",
  color: "green",
  traits: ["old une", "vulture", "long-range weapon"],
  id: "ST13-004",
  canonicalId: "ST13-004",
  externalIds: { bandai: "gundam:st13-004" },
  slug: "gx-bit-st13-004",
  displayName: "GX-Bit",
  rulesText:
    "【Deploy】Look at the top card of your deck. Return it to the top or bottom of your deck.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-004",
  printings: [
    {
      id: "ST13-004",
      artId: "ST13-004",
      setCode: "ST13",
      collectorNumber: "ST13-004",
      cardNumber: "ST13-004",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-004.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-004-p1",
      artId: "ST13-004_p1",
      setCode: "ST13",
      collectorNumber: "ST13-004-p1",
      cardNumber: "ST13-004",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-004_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-004",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-004.webp?261016",
  legality: "legal",
  sourceTitle: "After War Gundam X",
  level: 2,
  cost: 2,
  ap: 3,
  hp: 1,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Look at the top card of your deck. Return it to the top or bottom of your deck.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          action: {
            action: "lookAtTopDeck",
            count: 1,
            return: "topAndBottom",
          },
        },
      ],
      sourceText:
        "【Deploy】Look at the top card of your deck. Return it to the top or bottom of your deck.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
