import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06WaldfeldSGaiaGundam015: UnitCard = {
  cardNumber: "GD06-015",
  name: "Waldfeld's Gaia Gundam",
  type: "unit",
  color: "blue",
  traits: ["orb"],
  id: "GD06-015",
  canonicalId: "GD06-015",
  externalIds: { bandai: "gundam:gd06-015" },
  slug: "waldfeld-s-gaia-gundam-gd06-015",
  displayName: "Waldfeld's Gaia Gundam",
  rulesText:
    "【During Pair･(Orb) Pilot】This Unit gains<Blocker>.\n\r\n(Rest this Unit to change the attack target to it.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-015",
  printings: [
    {
      id: "GD06-015",
      artId: "GD06-015",
      setCode: "GD06",
      collectorNumber: "GD06-015",
      cardNumber: "GD06-015",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-015.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-015",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-015.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 5,
  cost: 3,
  ap: 3,
  hp: 5,
  linkCondition: "[Andrew Waldfeld]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【During Pair･(Orb) Pilot】This Unit gains<Blocker>.\n\r\n(Rest this Unit to change the attack target to it.)",
  effects: [
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "duringPair",
          },
        ],
        qualification: {
          attribute: "trait",
          comparison: "includes",
          value: "orb",
        },
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "Blocker",
            duration: "permanent",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText:
        "【During Pair·(Orb) Pilot】This Unit gains <Blocker>. (Rest this Unit to change the attack target to it.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
