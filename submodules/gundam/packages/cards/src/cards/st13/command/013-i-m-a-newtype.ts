import type { CommandCard } from "@tcg/gundam-types";

export const st13IMANewtype013: CommandCard = {
  cardNumber: "ST13-013",
  name: "I'm a Newtype",
  type: "command",
  color: "green",
  traits: ["sra", "newtype"],
  id: "ST13-013",
  canonicalId: "ST13-013",
  externalIds: { bandai: "gundam:st13-013" },
  slug: "i-m-a-newtype-st13-013",
  displayName: "I'm a Newtype",
  rulesText:
    "【Main】Deploy 1 to 2 [Bit / Funnel]((Long-Range Weapon)･AP2･HP2･This Unit can't be paired with a Pilot or attack) Unit tokens.\n【Pilot】[Carris Nautilus]",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-013",
  printings: [
    {
      id: "ST13-013",
      artId: "ST13-013",
      setCode: "ST13",
      collectorNumber: "ST13-013",
      cardNumber: "ST13-013",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-013.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-013-p1",
      artId: "ST13-013_p1",
      setCode: "ST13",
      collectorNumber: "ST13-013-p1",
      cardNumber: "ST13-013",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-013_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-013",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-013.webp?261016",
  legality: "legal",
  sourceTitle: "After War Gundam X",
  level: 4,
  cost: 1,
  pilotName: "Carris Nautilus",
  apBonus: 1,
  hpBonus: 1,
  effect:
    "【Main】Deploy 1 to 2 [Bit / Funnel]((Long-Range Weapon)･AP2･HP2･This Unit can't be paired with a Pilot or attack) Unit tokens.\n【Pilot】[Carris Nautilus]",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["main"],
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
        "【Main】Deploy 1 to 2 [Bit / Funnel]((Long-Range Weapon)·AP2·HP2·This Unit can't be paired with a Pilot or attack) Unit tokens.",
    },
  ],
  keywordEffects: [],
  rarity: "common",
};
