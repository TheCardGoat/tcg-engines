import type { LeaderCard } from "@tcg/op-types";
import { op14eb04BoaHancockOp14041041I18n } from "./op14-041-boa-hancock-op14-041.i18n.ts";

export const op14eb04BoaHancockOp14041041: LeaderCard = {
  id: "OP14-041",
  canonicalId: "OP14-041",
  slug: "boa-hancock-op14-041",
  name: "Boa Hancock",
  printings: [
    {
      id: "OP14-041",
      artId: "OP14-041",
      setCode: "OP14",
      collectorNumber: "041",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP14-041_MBtOATa.jpg",
      label: "Boa Hancock - OP14-041",
    },
    {
      id: "OP14-041_p1",
      artId: "OP14-041_p1",
      setCode: "OP14",
      collectorNumber: "041",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP14-041_p1_waNoiMm.jpg",
      label: "Boa Hancock - OP14-041 (Alternate Art)",
    },
    {
      id: "OP14-041_p3",
      artId: "OP14-041_p3",
      setCode: "OP14",
      collectorNumber: "041",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP14-041_p3.png",
    },
  ],
  cardType: "leader",
  color: ["blue", "yellow"],
  rarity: "L",
  setId: "OP14",
  power: 5000,
  life: 4,
  traits: ["The Seven Warlords of the Sea", "Kuja Pirates"],
  attribute: "special",
  effect:
    "[Opponent's Turn] When you play a Character, draw 1 card. [DON!!x1] [Once Per Turn] When one of your {Amazon Lily} or {Kuja Pirates} type Characters with 5000 base power or more is K.O.'d add up to 1 card from the top of your opponent's Life cards to the owner's hand.",
  effects: {
    effects: [
      {
        trigger: "whenYouPlayCharacter",
        conditions: [
          {
            condition: "turn",
            value: "opponent",
          },
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
        ],
      },
      {
        trigger: "whenCharacterKod",
        eventFilter: {
          player: "self",
          filters: [
            {
              filter: "anyOf",
              groups: [
                [{ filter: "trait", value: "Amazon Lily", match: "exact" }],
                [{ filter: "trait", value: "Kuja Pirates", match: "exact" }],
              ],
            },
            {
              filter: "basePower",
              comparison: "gte",
              value: 5000,
            },
          ],
        },
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "removeFromLife",
            player: "opponent",
            count: {
              amount: 1,
              upTo: true,
            },
            destination: "hand",
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op14eb04BoaHancockOp14041041I18n,
};
