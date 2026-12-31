import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06Gfred051: UnitCard = {
  cardNumber: "GD06-051",
  name: "GFreD",
  type: "unit",
  color: "purple",
  traits: ["zeon", "alphacide"],
  id: "GD06-051",
  canonicalId: "GD06-051",
  externalIds: { bandai: "gundam:gd06-051" },
  slug: "gfred-gd06-051",
  displayName: "GFreD",
  rulesText:
    "【Activate･Main】【Once per Turn】②, rest this Unit：Choose 1 (Alphacide) Unit card that is Lv.5 or lower from your trash. Deploy it.\n【Deploy】If another friendly (Alphacide) Unit is in play, this Unit gains the following effect during this turn:\n\r\n■At the end of the turn, choose 2 of your Resources. Set them as active.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-051",
  printings: [
    {
      id: "GD06-051",
      artId: "GD06-051",
      setCode: "GD06",
      collectorNumber: "GD06-051",
      cardNumber: "GD06-051",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-051.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-051-p1",
      artId: "GD06-051_p1",
      setCode: "GD06",
      collectorNumber: "GD06-051-p1",
      cardNumber: "GD06-051",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-051_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-051",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-051.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 6,
  cost: 5,
  ap: 5,
  hp: 4,
  linkCondition: "[Nyaan]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Activate･Main】【Once per Turn】②, rest this Unit：Choose 1 (Alphacide) Unit card that is Lv.5 or lower from your trash. Deploy it.\n【Deploy】If another friendly (Alphacide) Unit is in play, this Unit gains the following effect during this turn:\n\r\n■At the end of the turn, choose 2 of your Resources. Set them as active.",
  effects: [
    {
      type: "activated",
      activation: { timing: ["activate:main"], restrictions: [{ type: "oncePerTurn" }] },
      cost: { payResources: 2, restTarget: { owner: "self", cardType: "unit", state: "active" } },
      directives: [
        {
          action: {
            action: "deploy",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                { attribute: "level", comparison: "lte", value: 5 },
                { attribute: "trait", comparison: "includes", value: "alphacide" },
              ],
              zone: "trash",
            },
          },
        },
      ],
      sourceText:
        "【Activate·Main】【Once per Turn】②, rest this Unit：Choose 1 (Alphacide) Unit card that is Lv.5 or lower from your trash. Deploy it.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
        conditions: [
          {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 1,
            excludeSelf: true,
            hasTrait: "alphacide",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "createDelayedTrigger",
            duration: "thisTurn",
            eventType: "turnEnded",
            eventCardFilter: { owner: "self", cardType: "unit" },
            effect: {
              type: "triggered",
              activation: { timing: ["endOfTurn"] },
              directives: [
                {
                  action: {
                    action: "setActive",
                    target: { owner: "friendly", zone: "resourceArea", count: 2 },
                  },
                },
              ],
              sourceText: "At the end of the turn, choose 2 of your Resources. Set them as active.",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】If another friendly (Alphacide) Unit is in play, this Unit gains the following effect during this turn: ■At the end of the turn, choose 2 of your Resources. Set them as active.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
