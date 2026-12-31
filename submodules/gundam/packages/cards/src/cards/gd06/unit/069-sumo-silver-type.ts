import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06SumoSilverType069: UnitCard = {
  cardNumber: "GD06-069",
  name: "SUMO Silver Type",
  type: "unit",
  color: "white",
  traits: ["dianna counter"],
  id: "GD06-069",
  canonicalId: "GD06-069",
  externalIds: { bandai: "gundam:gd06-069" },
  slug: "sumo-silver-type-gd06-069",
  displayName: "SUMO Silver Type",
  rulesText:
    "<Blocker> (Rest this Unit to change the attack target to it.)\n【Activate･Action】【Once per Turn】①：Choose 1 of your damaged (Dianna Counter) Units. It recovers 1 HP.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-069",
  printings: [
    {
      id: "GD06-069",
      artId: "GD06-069",
      setCode: "GD06",
      collectorNumber: "GD06-069",
      cardNumber: "GD06-069",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-069.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-069-p1",
      artId: "GD06-069_p1",
      setCode: "GD06",
      collectorNumber: "GD06-069-p1",
      cardNumber: "GD06-069",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-069_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-069",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-069.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 4,
  cost: 3,
  ap: 4,
  hp: 3,
  linkCondition: "(Moonrace) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "<Blocker> (Rest this Unit to change the attack target to it.)\n【Activate･Action】【Once per Turn】①：Choose 1 of your damaged (Dianna Counter) Units. It recovers 1 HP.",
  effects: [
    {
      type: "activated",
      activation: {
        timing: ["activate:action"],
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
            action: "recoverHP",
            amount: 1,
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              state: "damaged",
              attributeFilters: [
                {
                  attribute: "trait",
                  comparison: "includes",
                  value: "dianna counter",
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Activate·Action】【Once per Turn】①：Choose 1 of your damaged (Dianna Counter) Units. It recovers 1 HP.",
    },
  ] as CardEffect[],
  keywordEffects: [{ keyword: "Blocker" }],
  rarity: "rare",
};
