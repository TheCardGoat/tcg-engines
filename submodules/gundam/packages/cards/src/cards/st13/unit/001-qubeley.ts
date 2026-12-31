import type { UnitCard } from "@tcg/gundam-types";

export const st13Qubeley001: UnitCard = {
  cardNumber: "ST13-001",
  name: "Qubeley",
  type: "unit",
  color: "green",
  traits: ["neo zeon"],
  id: "ST13-001",
  canonicalId: "ST13-001",
  externalIds: { bandai: "gundam:st13-001" },
  slug: "qubeley-st13-001",
  displayName: "Qubeley",
  rulesText:
    "【Once per Turn】During your turn, when you pair a Pilot with one of your Units, deploy 1 to 2 [Bit / Funnel]((Long-Range Weapon)･AP2･HP2･This Unit can't be paired with a Pilot or attack) Unit tokens.\n【Activate･Main】【Once per Turn】①：Choose 1 of your Unit tokens and 1 enemy Unit. Begin a battle between them and only perform the damage step.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-001",
  printings: [
    {
      id: "ST13-001",
      artId: "ST13-001",
      setCode: "ST13",
      collectorNumber: "ST13-001",
      cardNumber: "ST13-001",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-001.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-001-p1",
      artId: "ST13-001_p1",
      setCode: "ST13",
      collectorNumber: "ST13-001-p1",
      cardNumber: "ST13-001",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-001_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-001",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-001.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Z Gundam",
  level: 7,
  cost: 5,
  ap: 5,
  hp: 5,
  linkCondition: "[Haman Karn]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Once per Turn】During your turn, when you pair a Pilot with one of your Units, deploy 1 to 2 [Bit / Funnel]((Long-Range Weapon)･AP2･HP2･This Unit can't be paired with a Pilot or attack) Unit tokens.\n【Activate･Main】【Once per Turn】①：Choose 1 of your Unit tokens and 1 enemy Unit. Begin a battle between them and only perform the damage step.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["whenPaired"],
        conditions: [
          {
            type: "eventPlayerIsSelf",
          },
          {
            type: "isTurn",
            whose: "friendly",
          },
        ],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
      },
      directives: [
        {
          kind: "chooseOne",
          options: [
            {
              label: "Deploy 1 Bit / Funnel token",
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
                    count: 1,
                  },
                },
              ],
            },
            {
              label: "Deploy 2 Bit / Funnel tokens",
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
                    count: 2,
                  },
                },
              ],
            },
          ],
        },
      ],
      sourceText:
        "【Once per Turn】During your turn, when you pair a Pilot with one of your Units, deploy 1 to 2 [Bit / Funnel]((Long-Range Weapon)·AP2·HP2·This Unit can't be paired with a Pilot or attack) Unit tokens.",
    },
    {
      type: "activated",
      activation: {
        timing: ["activate:main"],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
      },
      cost: {
        payResources: 1,
      },
      directives: [
        {
          action: {
            action: "chooseBattleAttacker",
            target: {
              owner: "friendly",
              cardType: "unit",
              zone: "battleArea",
              count: 1,
              isToken: true,
            },
            defenderChosenBy: "controller",
          },
        },
      ],
      sourceText:
        "【Activate·Main】【Once per Turn】①：Choose 1 of your Unit tokens and 1 enemy Unit. Begin a battle between them and only perform the damage step.",
    },
  ],
  keywordEffects: [],
  rarity: "legendRare",
};
