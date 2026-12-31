import type { CharacterCard } from "@tcg/op-types";
import { op13Shanks028I18n } from "./op13-028-shanks.i18n.ts";

export const op13Shanks028: CharacterCard = {
  id: "OP13-028",
  canonicalId: "OP13-028",
  slug: "shanks/op13-028",
  name: "Shanks",
  printings: [
    {
      id: "OP13-028",
      artId: "OP13-028",
      setCode: "OP13",
      collectorNumber: "028",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-028_UaROPGm.jpg",
    },
    {
      id: "OP13-028_p1",
      artId: "OP13-028_p1",
      setCode: "OP13",
      collectorNumber: "028",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-028_p1_rvGiRHX.jpg",
    },
    {
      id: "OP13-028_p2",
      artId: "OP13-028_p2",
      setCode: "OP13",
      collectorNumber: "028",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-028_p2.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "SR",
  setId: "OP13",
  cost: 10,
  power: 12000,
  traits: ["FILM", "The Four Emperors", "Red-Haired Pirates"],
  attribute: "slash",
  effect:
    "[On Play] Set all of your DON!! cards as active. Then, you cannot play cards from your hand during this turn.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["costArea"],
              count: {
                amount: "all",
              },
            },
          },
          {
            action: "playRestriction",
            restriction: "cannotPlay",
            filters: [],
            sourceZones: ["hand"],
            origin: "command",
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: op13Shanks028I18n,
};
