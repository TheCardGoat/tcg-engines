import type { LeaderCard } from "@tcg/op-types";
import { st37MonkeyDLuffy001I18n } from "./st37-001-monkey-d-luffy.i18n.ts";

export const st37MonkeyDLuffy001: LeaderCard = {
  id: "ST37-001",
  canonicalId: "ST37-001",
  slug: "monkey-d-luffy/st37-001",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "ST37-001",
      artId: "ST37-001",
      setCode: "ST37",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-001.png",
    },
    {
      id: "ST37-001_p1",
      artId: "ST37-001_p1",
      setCode: "ST37",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-001_p1.png",
    },
  ],
  cardType: "leader",
  color: ["red", "blue"],
  rarity: "L",
  setId: "ST37",
  power: 5000,
  life: 3,
  traits: ["Alabasta", "Straw Hat Crew"],
  attribute: "strike",
  effect:
    "Under the rules of this game, you can only include {Alabasta} type cards in your deck.\n[When Attacking] Draw 2 cards. Then, at the end of this turn, trash cards from your hand until you have 7 cards in your hand.",
  effects: {
    deckBuildingRules: [
      {
        rule: "cannotInclude",
        filters: [
          {
            filter: "trait",
            value: "Alabasta",
            match: "exact",
            negate: true,
          },
        ],
      },
    ],
    effects: [
      {
        trigger: "whenAttacking",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2,
          },
          {
            action: "delayed",
            timing: "endOfThisTurn",
            actions: [
              {
                action: "trashFromHandUntil",
                player: "self",
                handSize: 7,
              },
            ],
          },
        ],
      },
    ],
  },
  i18n: st37MonkeyDLuffy001I18n,
};
