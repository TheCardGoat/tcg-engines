import type { CharacterCard } from "@tcg/op-types";
import { op09CatarinaDevon084I18n } from "./op09-084-catarina-devon.i18n.ts";

export const op09CatarinaDevon084: CharacterCard = {
  id: "OP09-084",
  canonicalId: "OP09-084",
  slug: "catarina-devon",
  name: "Catarina Devon",
  printings: [
    {
      id: "OP09-084",
      artId: "OP09-084",
      setCode: "OP09",
      collectorNumber: "084",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-084.jpg",
    },
    {
      id: "OP09-084_p1",
      artId: "OP09-084_p1",
      setCode: "OP09",
      collectorNumber: "084",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-084_p1.jpg",
    },
    {
      id: "OP09-084_r1",
      artId: "OP09-084_r1",
      setCode: "OP09",
      collectorNumber: "084",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-084_r1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "UC",
  setId: "OP09",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Blackbeard Pirates"],
  attribute: "special",
  effect:
    '[Activate: Main] [Once Per Turn] If your Leader has the "Blackbeard Pirates" type, this Character gains [Double Attack], [Banish] or [Blocker] until the end of your opponent\'s next turn.',
  effects: {
    effects: [
      {
        trigger: "activateMain",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Blackbeard Pirates",
            match: "exact",
          },
        ],
        actions: [
          {
            action: "choice",
            options: [
              [
                {
                  action: "grantKeyword",
                  target: {
                    player: "self",
                    zones: ["character"],
                    count: {
                      amount: 1,
                    },
                    self: true,
                  },
                  keyword: "doubleAttack",
                  duration: "untilEndOfOpponentNextTurn",
                },
              ],
              [
                {
                  action: "grantKeyword",
                  target: {
                    player: "self",
                    zones: ["character"],
                    count: {
                      amount: 1,
                    },
                    self: true,
                  },
                  keyword: "banish",
                  duration: "untilEndOfOpponentNextTurn",
                },
              ],
              [
                {
                  action: "grantKeyword",
                  target: {
                    player: "self",
                    zones: ["character"],
                    count: {
                      amount: 1,
                    },
                    self: true,
                  },
                  keyword: "blocker",
                  duration: "untilEndOfOpponentNextTurn",
                },
              ],
            ],
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op09CatarinaDevon084I18n,
};
