import type { LeaderCard } from "@tcg/op-types";
import { op14eb04GeckoMoriaOp14080080I18n } from "./op14-080-gecko-moria-op14-080.i18n.ts";

export const op14eb04GeckoMoriaOp14080080: LeaderCard = {
  id: "OP14-080",
  canonicalId: "OP14-080",
  slug: "gecko-moria-op14-080",
  name: "Gecko Moria",
  printings: [
    {
      id: "OP14-080",
      artId: "OP14-080",
      setCode: "OP14",
      collectorNumber: "080",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP14-080_n6bp0Ge.jpg",
      label: "Gecko Moria - OP14-080",
    },
    {
      id: "OP14-080_p1",
      artId: "OP14-080_p1",
      setCode: "OP14",
      collectorNumber: "080",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP14-080_p1.png",
    },
  ],
  cardType: "leader",
  color: ["black", "yellow"],
  rarity: "L",
  setId: "OP14",
  power: 5000,
  life: 4,
  traits: ["The Seven Warlords of the Sea", "Thriller Bark Pirates"],
  attribute: "special",
  effect:
    "[Activate: Main] [Once Per Turn] You may K.O. 1 of your {Thriller Bark Pirates} type Characters: Your Leader and all of your Characters gain +1000 power during this turn. [When Attacking] You may trash 3 cards from your hand: Add up to 1 card from the top of your deck to the top of your Life cards.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "koCharacter",
            amount: 1,
            filters: [
              {
                filter: "trait",
                value: "Thriller Bark Pirates",
                match: "exact",
              },
            ],
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: "all",
              },
            },
            value: 1000,
            duration: "thisTurn",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
      {
        trigger: "whenAttacking",
        costs: [
          {
            cost: "trashFromHand",
            amount: 3,
          },
        ],
        actions: [
          {
            action: "addToLife",
            target: {
              player: "self",
              zones: ["deck"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            position: "top",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op14eb04GeckoMoriaOp14080080I18n,
};
