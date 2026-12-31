import type { UnitCard } from "@tcg/gundam-types";

export const gd06MerrybellSBandit022: UnitCard = {
  cardNumber: "GD06-022",
  name: "Merrybell's Bandit",
  type: "unit",
  color: "green",
  traits: ["ghingnham fleet"],
  id: "GD06-022",
  canonicalId: "GD06-022",
  externalIds: { bandai: "gundam:gd06-022" },
  slug: "merrybell-s-bandit-gd06-022",
  displayName: "Merrybell's Bandit",
  rulesText:
    "【When Linked】Choose 1 enemy Unit with 3 or less AP. Begin a battle between this Unit and it and only perform the damage step.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-022",
  printings: [
    {
      id: "GD06-022",
      artId: "GD06-022",
      setCode: "GD06",
      collectorNumber: "GD06-022",
      cardNumber: "GD06-022",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-022.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-022-p1",
      artId: "GD06-022_p1",
      setCode: "GD06",
      collectorNumber: "GD06-022-p1",
      cardNumber: "GD06-022",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-022_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-022",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-022.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 6,
  cost: 4,
  ap: 4,
  hp: 4,
  linkCondition: "(Moonrace) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "【When Linked】Choose 1 enemy Unit with 3 or less AP. Begin a battle between this Unit and it and only perform the damage step.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["whenLinked"],
      },
      directives: [
        {
          action: {
            action: "beginDamageStepBattle",
            target: {
              owner: "opponent",
              cardType: "unit",
              zone: "battleArea",
              count: 1,
              attributeFilters: [{ attribute: "ap", comparison: "lte", value: 3 }],
            },
          },
        },
      ],
      sourceText:
        "【When Linked】Choose 1 enemy Unit with 3 or less AP. Begin a battle between this Unit and it and only perform the damage step.",
    },
  ],
  keywordEffects: [],
  rarity: "rare",
};
