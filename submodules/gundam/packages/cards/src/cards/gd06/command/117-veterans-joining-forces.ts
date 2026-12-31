import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06VeteransJoiningForces117: CommandCard = {
  cardNumber: "GD06-117",
  name: "Veterans Joining Forces",
  type: "command",
  color: "purple",
  traits: ["zeon", "delaz fleet"],
  id: "GD06-117",
  canonicalId: "GD06-117",
  externalIds: { bandai: "gundam:gd06-117" },
  slug: "veterans-joining-forces-gd06-117",
  displayName: "Veterans Joining Forces",
  rulesText:
    "【Action】Choose 1 rested friendly (Delaz Fleet) Unit. Change a battling enemy Unit's attack target to it.\n【Pilot】[Karius]",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-117",
  printings: [
    {
      id: "GD06-117",
      artId: "GD06-117",
      setCode: "GD06",
      collectorNumber: "GD06-117",
      cardNumber: "GD06-117",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-117.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-117",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-117.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 3,
  cost: 1,
  pilotName: "Karius",
  apBonus: 1,
  hpBonus: 1,
  effect:
    "【Action】Choose 1 rested friendly (Delaz Fleet) Unit. Change a battling enemy Unit's attack target to it.\n【Pilot】[Karius]",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["action"],
      },
      directives: [
        {
          action: {
            action: "changeAttackTarget",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              state: "rested",
              attributeFilters: [
                {
                  attribute: "trait",
                  comparison: "includes",
                  value: "delaz fleet",
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Action】Choose 1 rested friendly (Delaz Fleet) Unit. Change a battling enemy Unit's attack target to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
