import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06GraceUnderPressure105: CommandCard = {
  cardNumber: "GD06-105",
  name: "Grace Under Pressure",
  type: "command",
  color: "green",
  traits: [],
  id: "GD06-105",
  canonicalId: "GD06-105",
  externalIds: { bandai: "gundam:gd06-105" },
  slug: "grace-under-pressure-gd06-105",
  displayName: "Grace Under Pressure",
  rulesText:
    "【Main】Deploy 1 [Gundam Calibarn]((Academy)･AP5･HP3･<High-Maneuver>) Unit token or 1 [Gundam Aerial Rebuild]((Quiet Zero)･AP3･HP5･<Breach 3>) Unit token.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-105",
  printings: [
    {
      id: "GD06-105",
      artId: "GD06-105",
      setCode: "GD06",
      collectorNumber: "GD06-105",
      cardNumber: "GD06-105",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-105.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-105-p1",
      artId: "GD06-105_p1",
      setCode: "GD06",
      collectorNumber: "GD06-105-p1",
      cardNumber: "GD06-105",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-105_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-105",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-105.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam the Witch from Mercury",
  level: 5,
  cost: 3,
  effect:
    "【Main】Deploy 1 [Gundam Calibarn]((Academy)･AP5･HP3･<High-Maneuver>) Unit token or 1 [Gundam Aerial Rebuild]((Quiet Zero)･AP3･HP5･<Breach 3>) Unit token.",
  effects: [
    {
      type: "command",
      activation: { timing: ["main"] },
      directives: [
        {
          kind: "chooseOne",
          options: [
            {
              label: "Gundam Calibarn",
              directives: [
                {
                  action: {
                    action: "deployToken",
                    token: {
                      name: "Gundam Calibarn",
                      traits: ["academy"],
                      ap: 5,
                      hp: 3,
                      keywordEffects: [{ keyword: "HighManeuver" }],
                      deployState: "active",
                    },
                  },
                },
              ],
            },
            {
              label: "Gundam Aerial Rebuild",
              directives: [
                {
                  action: {
                    action: "deployToken",
                    token: {
                      name: "Gundam Aerial Rebuild",
                      traits: ["quiet zero"],
                      ap: 3,
                      hp: 5,
                      keywordEffects: [{ keyword: "Breach", value: 3 }],
                      deployState: "active",
                    },
                  },
                },
              ],
            },
          ],
        },
      ],
      sourceText:
        "【Main】Deploy 1 [Gundam Calibarn]((Academy)·AP5·HP3·<High-Maneuver>) Unit token or 1 [Gundam Aerial Rebuild]((Quiet Zero)·AP3·HP5·<Breach 3>) Unit token.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
