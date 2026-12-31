import type { LeaderCard } from "@tcg/op-types";
import { op10EustassCaptainKid099I18n } from "./op10-099-eustass-captain-kid.i18n.ts";

export const op10EustassCaptainKid099: LeaderCard = {
  id: "OP10-099",
  canonicalId: "OP10-099",
  slug: "eustass-captain-kid/op10-099",
  name: 'Eustass"Captain"Kid',
  printings: [
    {
      id: "OP10-099",
      artId: "OP10-099",
      setCode: "OP10",
      collectorNumber: "099",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-099.jpg",
    },
    {
      id: "OP10-099_p1",
      artId: "OP10-099_p1",
      setCode: "OP10",
      collectorNumber: "099",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-099_p1.jpg",
    },
    {
      id: "OP10-099_p2",
      artId: "OP10-099_p2",
      setCode: "OP10",
      collectorNumber: "099",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-099_p2.png",
    },
  ],
  cardType: "leader",
  color: ["yellow"],
  rarity: "L",
  setId: "OP10",
  power: 5000,
  life: 5,
  traits: ["Supernovas", "Kid Pirates"],
  attribute: "special",
  effect:
    '[End of Your Turn] You may turn 1 card from the top of your Life cards face-up: Set up to 1 of your "Supernovas" type Characters with a cost of 3 to 8 as active. That Character gains [Blocker] until the end of your opponent\'s next turn.',
  effects: {
    effects: [
      {
        trigger: "endOfYourTurn",
        costs: [
          {
            cost: "turnLifeFaceUp",
            count: 1,
            faceUp: true,
          },
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "trait",
                  value: "Supernovas",
                  match: "exact",
                },
                {
                  filter: "cost",
                  comparison: "gte",
                  value: 3,
                },
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 8,
                },
              ],
            },
          },
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
            },
            keyword: "blocker",
            previousActionTargets: true,
            duration: "untilEndOfOpponentNextTurn",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op10EustassCaptainKid099I18n,
};
