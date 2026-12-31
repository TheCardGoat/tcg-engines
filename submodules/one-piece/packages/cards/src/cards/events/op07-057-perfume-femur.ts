import type { EventCard } from "@tcg/op-types";
import { op07PerfumeFemur057I18n } from "./op07-057-perfume-femur.i18n.ts";

export const op07PerfumeFemur057: EventCard = {
  id: "OP07-057",
  canonicalId: "OP07-057",
  slug: "perfume-femur",
  name: "Perfume Femur",
  printings: [
    {
      id: "OP07-057",
      artId: "OP07-057",
      setCode: "OP07",
      collectorNumber: "057",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-057.jpg",
    },
    {
      id: "OP07-057_p1",
      artId: "OP07-057_p1",
      setCode: "OP07",
      collectorNumber: "057",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-057_p1.png",
    },
  ],
  cardType: "event",
  color: ["blue"],
  rarity: "R",
  setId: "OP07",
  cost: 2,
  traits: ["The Seven Warlords of the Sea", "Kuja Pirates"],
  effect:
    "[Main] Select up to 1 of your [The Seven Warlords of the Sea] type Leader or Character cards and that card gains +2000 power during this turn. Then, if the selected card attacks during this turn, your opponent cannot activate [Blocker]. [Trigger] Draw 1 card.",
  effects: {
    effects: [
      {
        trigger: "main",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "trait",
                  value: "The Seven Warlords of the Sea",
                  match: "exact",
                },
              ],
            },
            value: 2000,
            duration: "thisTurn",
          },
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            keyword: "unblockable",
            duration: "thisTurn",
            previousActionTargets: true,
          },
        ],
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
        ],
      },
    ],
  },
  i18n: op07PerfumeFemur057I18n,
};
