import type { CommandCard } from "@tcg/gundam-types";

export const st12TheFinalVictor013: CommandCard = {
  cardNumber: "ST12-013",
  name: "The Final Victor",
  type: "command",
  color: "red",
  traits: [],
  id: "ST12-013",
  canonicalId: "ST12-013",
  externalIds: { bandai: "gundam:st12-013" },
  slug: "the-final-victor-st12-013",
  displayName: "The Final Victor",
  rulesText:
    "【Burst】Choose 1 enemy Unit. Deal 1 damage to it.\n【Main】Choose 1 enemy player. You and that player each choose 1 of your own Units. Begin a battle between them and only perform the damage step.\n\n(You choose first, then your opponent.)",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-013",
  printings: [
    {
      id: "ST12-013",
      artId: "ST12-013",
      setCode: "ST12",
      collectorNumber: "ST12-013",
      cardNumber: "ST12-013",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-013.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-013-p1",
      artId: "ST12-013_p1",
      setCode: "ST12",
      collectorNumber: "ST12-013-p1",
      cardNumber: "ST12-013",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-013_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
  ],
  selectedPrintingId: "ST12-013",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-013.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing",
  level: 6,
  cost: 2,
  effect:
    "【Burst】Choose 1 enemy Unit. Deal 1 damage to it.\n【Main】Choose 1 enemy player. You and that player each choose 1 of your own Units. Begin a battle between them and only perform the damage step.\n\n(You choose first, then your opponent.)",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
            },
          },
        },
      ],
      sourceText: "【Burst】Choose 1 enemy Unit. Deal 1 damage to it.",
    },
    {
      type: "command",
      activation: {
        timing: ["main"],
      },
      directives: [
        {
          action: {
            action: "chooseBattleAttacker",
            target: { owner: "friendly", cardType: "unit", zone: "battleArea", count: 1 },
            defenderChosenBy: "opponent",
          },
        },
      ],
      sourceText:
        "【Main】Choose 1 enemy player. You and that player each choose 1 of your own Units. Begin a battle between them and only perform the damage step. (You choose first, then your opponent.)",
    },
  ],
  keywordEffects: [],
  rarity: "common",
};
