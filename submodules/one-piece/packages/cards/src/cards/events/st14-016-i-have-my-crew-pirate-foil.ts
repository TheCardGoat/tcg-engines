import type { EventCard } from "@tcg/op-types";
import { prb02IHaveMyCrewPirateFoil016I18n } from "./st14-016-i-have-my-crew-pirate-foil.i18n.ts";

export const prb02IHaveMyCrewPirateFoil016: EventCard = {
  id: "ST14-016",
  canonicalId: "ST14-016",
  slug: "i-have-my-crew-pirate-foil",
  name: "I Have My Crew!!",
  printings: [
    {
      id: "ST14-016",
      artId: "ST14-016",
      setCode: "ST14",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST14-016_r1.jpg",
      label: "I Have My Crew!! (Reprint)",
    },
    {
      id: "ST14-016_p1",
      artId: "ST14-016_p1",
      setCode: "ST14",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST14-016_p1.png",
    },
    {
      id: "ST14-016_r1",
      artId: "ST14-016_r1",
      setCode: "ST14",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST14-016_r1.png",
    },
  ],
  cardType: "event",
  color: ["black"],
  rarity: "C",
  setId: "ST14",
  cost: 1,
  traits: ["Straw Hat Crew"],
  effect:
    "[Main] Draw 1 card. Then, up to 1 of your Characters gains +3 cost until the end of your opponent's next turn.[Trigger] K.O. up to 1 of your opponent's Characters with a cost of 3 or less.",
  effects: {
    effects: [
      {
        trigger: "main",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
          {
            action: "modifyCost",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: 3,
            duration: "untilEndOfOpponentNextTurn",
          },
        ],
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 3,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: prb02IHaveMyCrewPirateFoil016I18n,
};
