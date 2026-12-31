import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06ShadowGundam066: UnitCard = {
  cardNumber: "GD06-066",
  name: "Shadow Gundam",
  type: "unit",
  color: "white",
  traits: ["mf"],
  id: "GD06-066",
  canonicalId: "GD06-066",
  externalIds: { bandai: "gundam:gd06-066" },
  slug: "shadow-gundam-gd06-066",
  displayName: "Shadow Gundam",
  rulesText:
    "<Blocker> (Rest this Unit to change the attack target to it.)\n【During Link】【Attack】Activate 【Action】 on the card paired with this Unit.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-066",
  printings: [
    {
      id: "GD06-066",
      artId: "GD06-066",
      setCode: "GD06",
      collectorNumber: "GD06-066",
      cardNumber: "GD06-066",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-066.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-066-p1",
      artId: "GD06-066_p1",
      setCode: "GD06",
      collectorNumber: "GD06-066-p1",
      cardNumber: "GD06-066",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-066_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-066",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-066.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Fighter G Gundam",
  level: 6,
  cost: 4,
  ap: 5,
  hp: 4,
  linkCondition: "(Gundam Fighter) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "<Blocker> (Rest this Unit to change the attack target to it.)\n【During Link】【Attack】Activate 【Action】 on the card paired with this Unit.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
        conditions: [
          {
            type: "duringLink",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "activatePairedCardTiming",
            timing: "action",
          },
        },
      ],
      sourceText: "【During Link】【Attack】Activate 【Action】 on the card paired with this Unit.",
    },
  ] as CardEffect[],
  keywordEffects: [{ keyword: "Blocker" }],
  rarity: "rare",
};
