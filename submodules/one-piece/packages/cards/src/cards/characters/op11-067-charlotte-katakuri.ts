import type { CharacterCard } from "@tcg/op-types";
import { op11CharlotteKatakuri067I18n } from "./op11-067-charlotte-katakuri.i18n.ts";

export const op11CharlotteKatakuri067: CharacterCard = {
  id: "OP11-067",
  canonicalId: "OP11-067",
  slug: "charlotte-katakuri/op11-067",
  name: "Charlotte Katakuri",
  printings: [
    {
      id: "OP11-067",
      artId: "OP11-067",
      setCode: "OP11",
      collectorNumber: "067",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-067.jpg",
    },
    {
      id: "OP11-067_p1",
      artId: "OP11-067_p1",
      setCode: "OP11",
      collectorNumber: "067",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-067_p1.jpg",
    },
    {
      id: "OP11-067_p2",
      artId: "OP11-067_p2",
      setCode: "OP11",
      collectorNumber: "067",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP11-067_p2.png",
    },
    {
      id: "OP11-067_p3",
      artId: "OP11-067_p3",
      setCode: "OP11",
      collectorNumber: "067",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP11-067_p3.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "SR",
  setId: "OP11",
  cost: 8,
  power: 8000,
  traits: ["Big Mom Pirates"],
  attribute: "strike",
  effect:
    '[Blocker]\n[End of Your Turn] Set up to 2 of your "Big Mom Pirates" type Characters with a cost of 3 or more as active. Then, add up to 1 DON!! card from your DON!! deck and rest it.',
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "endOfYourTurn",
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 2,
                upTo: true,
              },
              filters: [
                {
                  filter: "trait",
                  value: "Big Mom Pirates",
                  match: "exact",
                },
                {
                  filter: "cost",
                  comparison: "gte",
                  value: 3,
                },
              ],
            },
          },
          {
            action: "addDon",
            count: {
              amount: 1,
              upTo: true,
            },
            state: "rested",
          },
        ],
      },
    ],
  },
  i18n: op11CharlotteKatakuri067I18n,
};
