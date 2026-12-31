import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd03EliminateTarget110: CommandCard = {
  cardNumber: "GD03-110",
  name: "Eliminate Target",
  type: "command",
  color: "red",
  traits: [],
  id: "GD03-110",
  canonicalId: "GD03-110",
  externalIds: { bandai: "gundam:gd03-110" },
  slug: "eliminate-target/gd03-110",
  displayName: "Eliminate Target",
  set: { code: "GD03", name: "Steel Requiem[GD03]", packageId: "616103" },
  printNumber: "GD03-110",
  printings: [
    {
      id: "GD03-110",
      artId: "GD03-110",
      setCode: "GD03",
      collectorNumber: "GD03-110",
      cardNumber: "GD03-110",
      set: {
        code: "GD03",
        name: "Steel Requiem[GD03]",
        packageId: "616103",
      },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd03/GD03-110.webp",
      productName: "Steel Requiem[GD03]",
    },
    {
      id: "GD03-110_p1",
      artId: "GD03-110_p1",
      setCode: "GD03",
      collectorNumber: "GD03-110_p1",
      cardNumber: "GD03-110",
      set: { code: "GD03", name: "Store Tournament Participant Pack 05", packageId: "616901" },
      rarity: "uncommon",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD03-110_p1.webp?261016",
      productName: "Store Tournament Participant Pack 05",
    },
    {
      id: "GD03-110_p2",
      artId: "GD03-110_p2",
      setCode: "GD03",
      collectorNumber: "GD03-110_p2",
      cardNumber: "GD03-110",
      set: { code: "GD03", name: "Store Tournament Winner Pack 05", packageId: "616901" },
      rarity: "uncommon",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD03-110_p2.webp?261016",
      productName: "Store Tournament Winner Pack 05",
    },
  ],
  reprints: ["GD03-110", "GD03-110_p1", "GD03-110_p2"],
  selectedPrintingId: "GD03-110",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd03/GD03-110.webp",
  legality: "legal",
  level: 6,
  cost: 1,
  effect:
    "【Main】/【Action】Choose 1 Pilot paired with an enemy Unit that is Lv.5 or lower. Destroy it.",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["main", "action"],
      },
      directives: [
        {
          action: {
            action: "destroy",
            target: {
              owner: "opponent",
              cardType: "pilot",
              attributeFilters: [
                {
                  attribute: "pairedUnitLevel",
                  comparison: "lte",
                  value: 5,
                },
              ],
              count: 1,
            },
          },
        },
      ],
      sourceText:
        "【Main】/【Action】Choose 1 Pilot paired with an enemy Unit that is Lv.5 or lower. Destroy it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
