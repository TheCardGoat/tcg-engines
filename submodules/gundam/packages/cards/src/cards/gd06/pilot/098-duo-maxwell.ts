import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06DuoMaxwell098: PilotCard = {
  cardNumber: "GD06-098",
  name: "Duo Maxwell",
  type: "pilot",
  color: "white",
  traits: ["g team", "operation meteor"],
  id: "GD06-098",
  canonicalId: "GD06-098",
  externalIds: { bandai: "gundam:gd06-098" },
  slug: "duo-maxwell-gd06-098",
  displayName: "Duo Maxwell",
  rulesText:
    "【Burst】Add this card to your hand.\n【During Link】While this Unit is rested, friendly Bases can't receive damage from enemy Units whose Lv. are equal to or lower than this Unit.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-098",
  printings: [
    {
      id: "GD06-098",
      artId: "GD06-098",
      setCode: "GD06",
      collectorNumber: "GD06-098",
      cardNumber: "GD06-098",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-098.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-098",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-098.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing: Endless Waltz",
  level: 4,
  cost: 1,
  apBonus: 1,
  hpBonus: 2,
  effect:
    "【Burst】Add this card to your hand.\n【During Link】While this Unit is rested, friendly Bases can't receive damage from enemy Units whose Lv. are equal to or lower than this Unit.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "constant",
      activation: { conditions: [{ type: "duringLink" }, { type: "selfIsRested" }] },
      directives: [
        {
          action: {
            action: "preventDamage",
            target: { owner: "friendly", cardType: "base", zone: "baseSection", count: "all" },
            unitFilter: {
              owner: "opponent",
              cardType: "unit",
              attributeFilters: [
                { attribute: "level", comparison: "lte", value: { ref: "source", stat: "level" } },
              ],
            },
            source: "enemy",
            sourceCardType: "unit",
            duration: "permanent",
          },
        },
      ],
      sourceText:
        "【During Link】While this Unit is rested, friendly Bases can't receive damage from enemy Units whose Lv. are equal to or lower than this Unit.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
