import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06GodOfWarGhingnham109: CommandCard = {
  cardNumber: "GD06-109",
  name: "God of War Ghingnham",
  type: "command",
  color: "green",
  traits: ["ghingnham fleet"],
  id: "GD06-109",
  canonicalId: "GD06-109",
  externalIds: { bandai: "gundam:gd06-109" },
  slug: "god-of-war-ghingnham-gd06-109",
  displayName: "God of War Ghingnham",
  rulesText:
    "【Main】Deploy 1 rested [Turn X (Arms)]((Ghingnham Fleet) (Long-Range Weapon)･AP2･HP3) Unit token or 1 rested [Turn X (Legs)]((Ghingnham Fleet) (Long-Range Weapon)･AP3･HP2) Unit token.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-109",
  printings: [
    {
      id: "GD06-109",
      artId: "GD06-109",
      setCode: "GD06",
      collectorNumber: "GD06-109",
      cardNumber: "GD06-109",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-109.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-109",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-109.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 4,
  cost: 1,
  effect:
    "【Main】Deploy 1 rested [Turn X (Arms)]((Ghingnham Fleet) (Long-Range Weapon)･AP2･HP3) Unit token or 1 rested [Turn X (Legs)]((Ghingnham Fleet) (Long-Range Weapon)･AP3･HP2) Unit token.",
  effects: [
    {
      type: "command",
      activation: { timing: ["main"] },
      directives: [
        {
          kind: "chooseOne",
          options: [
            {
              label: "Turn X (Arms)",
              directives: [
                {
                  action: {
                    action: "deployToken",
                    token: {
                      name: "Turn X (Arms)",
                      traits: ["ghingnham fleet", "long-range weapon"],
                      ap: 2,
                      hp: 3,
                      deployState: "rested",
                    },
                  },
                },
              ],
            },
            {
              label: "Turn X (Legs)",
              directives: [
                {
                  action: {
                    action: "deployToken",
                    token: {
                      name: "Turn X (Legs)",
                      traits: ["ghingnham fleet", "long-range weapon"],
                      ap: 3,
                      hp: 2,
                      deployState: "rested",
                    },
                  },
                },
              ],
            },
          ],
        },
      ],
      sourceText:
        "【Main】Deploy 1 rested [Turn X (Arms)]((Ghingnham Fleet) (Long-Range Weapon)·AP2·HP3) Unit token or 1 rested [Turn X (Legs)]((Ghingnham Fleet) (Long-Range Weapon)·AP3·HP2) Unit token.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
