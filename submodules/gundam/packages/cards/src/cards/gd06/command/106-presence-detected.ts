import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06PresenceDetected106: CommandCard = {
  cardNumber: "GD06-106",
  name: "Presence Detected",
  type: "command",
  color: "green",
  traits: [],
  id: "GD06-106",
  canonicalId: "GD06-106",
  externalIds: { bandai: "gundam:gd06-106" },
  slug: "presence-detected-gd06-106",
  displayName: "Presence Detected",
  rulesText:
    "【Action】During this battle, your shield area cards can't receive damage from enemy Units with 6 or less AP.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-106",
  printings: [
    {
      id: "GD06-106",
      artId: "GD06-106",
      setCode: "GD06",
      collectorNumber: "GD06-106",
      cardNumber: "GD06-106",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-106.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-106",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-106.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 4,
  cost: 1,
  effect:
    "【Action】During this battle, your shield area cards can't receive damage from enemy Units with 6 or less AP.",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["action"],
      },
      directives: [
        {
          action: {
            action: "preventDamageToZone",
            protectedArea: {
              kind: "shieldArea",
            },
            unitFilter: {
              owner: "opponent",
              cardType: "unit",
              attributeFilters: [
                {
                  attribute: "ap",
                  comparison: "lte",
                  value: 6,
                },
              ],
            },
            duration: "thisBattle",
          },
        },
      ],
      sourceText:
        "【Action】During this battle, your shield area cards can't receive damage from enemy Units with 6 or less AP.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
