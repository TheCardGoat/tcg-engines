import type { UnitCard } from "@tcg/gundam-types";

export const st14TheO001: UnitCard = {
  cardNumber: "ST14-001",
  name: "The-O",
  type: "unit",
  color: "white",
  traits: ["titans", "jupitris"],
  id: "ST14-001",
  canonicalId: "ST14-001",
  externalIds: { bandai: "gundam:st14-001" },
  slug: "the-o-st14-001",
  displayName: "The-O",
  rulesText:
    "<Suppression> (Damage to Shields by an attack is dealt to the first 2 cards simultaneously.)\nEach enemy player's rested Units with the lowest Lv. won't be set as active during the start phase of their turn.",
  set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
  printNumber: "ST14-001",
  printings: [
    {
      id: "ST14-001",
      artId: "ST14-001",
      setCode: "ST14",
      collectorNumber: "ST14-001",
      cardNumber: "ST14-001",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-001.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
    {
      id: "ST14-001-p1",
      artId: "ST14-001_p1",
      setCode: "ST14",
      collectorNumber: "ST14-001-p1",
      cardNumber: "ST14-001",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-001_p1.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
  ],
  selectedPrintingId: "ST14-001",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-001.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Z Gundam",
  level: 9,
  cost: 8,
  ap: 6,
  hp: 7,
  linkCondition: "[Paptimus Scirocco]",
  battlefieldZones: ["space", "earth"],
  effect:
    "<Suppression> (Damage to Shields by an attack is dealt to the first 2 cards simultaneously.)\nEach enemy player's rested Units with the lowest Lv. won't be set as active during the start phase of their turn.",
  effects: [
    {
      type: "constant",
      activation: {},
      directives: [
        {
          action: {
            action: "preventActive",
            target: {
              owner: "opponent",
              cardType: "unit",
              zone: "battleArea",
              state: "rested",
              lowest: "level",
              count: "all",
            },
          },
        },
      ],
      sourceText:
        "Each enemy player's rested Units with the lowest Lv. won't be set as active during the start phase of their turn.",
    },
  ],
  keywordEffects: [{ keyword: "Suppression" }],
  rarity: "legendRare",
};
