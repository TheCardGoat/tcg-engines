import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const st13SulettaMercury012: PilotCard = {
  cardNumber: "ST13-012",
  name: "Suletta Mercury",
  type: "pilot",
  color: "red",
  traits: ["academy"],
  id: "ST13-012",
  canonicalId: "ST13-012",
  externalIds: { bandai: "gundam:st13-012" },
  slug: "suletta-mercury-st13-012",
  displayName: "Suletta Mercury",
  rulesText:
    "【Burst】Add this card to your hand.\n【Once per Turn】When an enemy Unit is destroyed with effect damage while this Unit is attacking, draw 1.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-012",
  printings: [
    {
      id: "ST13-012",
      artId: "ST13-012",
      setCode: "ST13",
      collectorNumber: "ST13-012",
      cardNumber: "ST13-012",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-012.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-012-p1",
      artId: "ST13-012_p1",
      setCode: "ST13",
      collectorNumber: "ST13-012-p1",
      cardNumber: "ST13-012",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-012_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-012",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-012.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam the Witch from Mercury",
  level: 4,
  cost: 1,
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Burst】Add this card to your hand.\n【Once per Turn】When an enemy Unit is destroyed with effect damage while this Unit is attacking, draw 1.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "addSelfToHand",
          },
        },
      ],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["onUnitDestroyedByEffectDamage"],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
        conditions: [
          {
            type: "selfIsAttacking",
          },
          {
            type: "eventDefeatedCardMatches",
            target: {
              owner: "opponent",
              cardType: "unit",
            },
          },
        ],
      },
      directives: [
        {
          action: {
            action: "draw",
            count: 1,
          },
        },
      ],
      sourceText:
        "【Once per Turn】When an enemy Unit is destroyed with effect damage while this Unit is attacking, draw 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
