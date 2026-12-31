import type { CharacterCard } from "@tcg/op-types";
import { op03CharlotteKatakuri123I18n } from "./op03-123-charlotte-katakuri.i18n.ts";

export const op03CharlotteKatakuri123: CharacterCard = {
  id: "OP03-123",
  canonicalId: "OP03-123",
  slug: "charlotte-katakuri/op03-123",
  name: "Charlotte Katakuri",
  printings: [
    {
      id: "OP03-123",
      artId: "OP03-123",
      setCode: "OP03",
      collectorNumber: "123",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-123.jpg",
    },
    {
      id: "OP03-123_p1",
      artId: "OP03-123_p1",
      setCode: "OP03",
      collectorNumber: "123",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-123_p1.jpg",
    },
    {
      id: "OP03-123_p4",
      artId: "OP03-123_p4",
      setCode: "OP03",
      collectorNumber: "123",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-123_p4.jpg",
      label: "Charlotte Katakuri (Alternate Art)",
    },
    {
      id: "OP03-123_r1",
      artId: "OP03-123_r1",
      setCode: "OP03",
      collectorNumber: "123",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-123_r1.jpg",
    },
    {
      id: "OP03-123_p2",
      artId: "OP03-123_p2",
      setCode: "OP03",
      collectorNumber: "123",
      rarity: "SEC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-123_p2.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "SEC",
  setId: "OP03",
  cost: 8,
  power: 8000,
  traits: ["Big Mom Pirates"],
  attribute: "strike",

  effect:
    "[On Play] Add up to 1 Character with a cost of 8 or less to the top or bottom of the owner's Life cards face-up.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "addToLife",
            target: {
              player: "any",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 8,
                },
              ],
            },
            position: "choice",
            faceUp: true,
          },
        ],
      },
    ],
  },
  i18n: op03CharlotteKatakuri123I18n,
};
