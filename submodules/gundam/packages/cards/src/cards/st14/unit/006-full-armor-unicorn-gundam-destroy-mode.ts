import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st14FullArmorUnicornGundamDestroyMode006: UnitCard = {
  cardNumber: "ST14-006",
  name: "Full Armor Unicorn Gundam (Destroy Mode)",
  type: "unit",
  color: "green",
  traits: ["civilian"],
  id: "ST14-006",
  canonicalId: "ST14-006",
  externalIds: { bandai: "gundam:st14-006" },
  slug: "full-armor-unicorn-gundam-destroy-mode-st14-006",
  displayName: "Full Armor Unicorn Gundam (Destroy Mode)",
  rulesText:
    "【Deploy】Look at the top 3 cards of your deck. You may reveal a number of cards equal to the number of enemy players among them and add them to your hand. Return the remaining cards randomly to the bottom of your deck.\n【During Pair】【Once per Turn】When this Unit would receive battle damage from an enemy Unit with AP equal to or less than it, it doesn't receive that damage.",
  set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
  printNumber: "ST14-006",
  printings: [
    {
      id: "ST14-006",
      artId: "ST14-006",
      setCode: "ST14",
      collectorNumber: "ST14-006",
      cardNumber: "ST14-006",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-006.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
    {
      id: "ST14-006-p1",
      artId: "ST14-006_p1",
      setCode: "ST14",
      collectorNumber: "ST14-006-p1",
      cardNumber: "ST14-006",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-006_p1.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
  ],
  selectedPrintingId: "ST14-006",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-006.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Unicorn",
  level: 8,
  cost: 6,
  ap: 3,
  hp: 6,
  linkCondition: "[Banagher Links]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Look at the top 3 cards of your deck. You may reveal a number of cards equal to the number of enemy players among them and add them to your hand. Return the remaining cards randomly to the bottom of your deck.\n【During Pair】【Once per Turn】When this Unit would receive battle damage from an enemy Unit with AP equal to or less than it, it doesn't receive that damage.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "lookAtTopDeck",
            count: 3,
            return: "chooseTop",
            randomizeRemainingToBottom: true,
            tutorFilter: { owner: "friendly", count: 1 },
          },
        },
      ],
      sourceText:
        "【Deploy】Look at the top 3 cards of your deck. You may reveal a number of cards equal to the number of enemy players among them and add them to your hand. Return the remaining cards randomly to the bottom of your deck.",
    },
    {
      type: "constant",
      activation: { conditions: [{ type: "duringPair" }], restrictions: [{ type: "oncePerTurn" }] },
      directives: [
        {
          action: {
            action: "preventDamage",
            target: { owner: "self", cardType: "unit" },
            unitFilter: {
              owner: "opponent",
              cardType: "unit",
              attributeFilters: [
                { attribute: "ap", comparison: "lte", value: { ref: "source", stat: "ap" } },
              ],
            },
            source: "enemy",
            damageType: "battle",
          },
        },
      ],
      sourceText:
        "【During Pair】【Once per Turn】When this Unit would receive battle damage from an enemy Unit with AP equal to or less than it, it doesn't receive that damage.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
