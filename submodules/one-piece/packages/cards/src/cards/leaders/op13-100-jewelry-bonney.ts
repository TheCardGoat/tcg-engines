import type { LeaderCard } from "@tcg/op-types";
import { op13JewelryBonney100I18n } from "./op13-100-jewelry-bonney.i18n.ts";

export const op13JewelryBonney100: LeaderCard = {
  id: "OP13-100",
  canonicalId: "OP13-100",
  slug: "jewelry-bonney/op13-100",
  name: "Jewelry Bonney",
  printings: [
    {
      id: "OP13-100",
      artId: "OP13-100",
      setCode: "OP13",
      collectorNumber: "100",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-100_JM8KNLW.jpg",
    },
    {
      id: "OP13-100_p1",
      artId: "OP13-100_p1",
      setCode: "OP13",
      collectorNumber: "100",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-100_p1_IzreIOG.jpg",
    },
    {
      id: "OP13-100_p2",
      artId: "OP13-100_p2",
      setCode: "OP13",
      collectorNumber: "100",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-100_p2.png",
    },
  ],
  cardType: "leader",
  color: ["yellow"],
  rarity: "L",
  setId: "OP13",
  power: 5000,
  life: 5,
  traits: ["Egghead", "Bonney Pirates"],
  attribute: "special",
  effect:
    "[Your Turn] [Once Per Turn] This effect can be activated when you play a Character with a [Trigger]. Give up to 2 rested DON!! cards to 1 of your Leader or Character cards.",
  effects: {
    effects: [
      {
        trigger: "whenTriggerCharacterPlayed",
        conditions: [
          {
            condition: "turn",
            value: "your",
          },
        ],
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
              },
            },
            count: {
              amount: 2,
              upTo: true,
            },
            donState: "rested",
          },
        ],
        oncePerTurn: true,
        optional: true,
      },
    ],
  },
  i18n: op13JewelryBonney100I18n,
};
