import type { CharacterCard } from "@tcg/op-types";
import { st37MonkeyDLuffy007I18n } from "./st37-007-monkey-d-luffy.i18n.ts";

export const st37MonkeyDLuffy007: CharacterCard = {
  id: "ST37-007",
  canonicalId: "ST37-007",
  slug: "monkey-d-luffy/st37-007",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "ST37-007",
      artId: "ST37-007",
      setCode: "ST37",
      collectorNumber: "007",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-007.png",
    },
    {
      id: "ST37-007_p1",
      artId: "ST37-007_p1",
      setCode: "ST37",
      collectorNumber: "007",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-007_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "SR",
  setId: "ST37",
  cost: 7,
  power: 9000,
  traits: ["Alabasta", "Straw Hat Crew"],
  attribute: "strike",
  effect:
    "[Rush] (This card can attack on the turn in which it is played.)\n[Activate: Main] [Once Per Turn] You may trash 1 card from your hand: Negate the effect of up to 1 of your opponent's Characters with 10000 power or less during this turn.",
  effects: {
    keywords: ["rush"],
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "negateEffects",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "power",
                  comparison: "lte",
                  value: 10000,
                },
              ],
            },
            duration: "thisTurn",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: st37MonkeyDLuffy007I18n,
};
