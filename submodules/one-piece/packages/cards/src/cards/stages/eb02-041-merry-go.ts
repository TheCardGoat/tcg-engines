import type { StageCard } from "@tcg/op-types";
import { eb02MerryGo041I18n } from "./eb02-041-merry-go.i18n.ts";

export const eb02MerryGo041: StageCard = {
  id: "EB02-041",
  canonicalId: "EB02-041",
  slug: "merry-go/eb02-041",
  name: "Merry Go",
  printings: [
    {
      id: "EB02-041",
      artId: "EB02-041",
      setCode: "EB02",
      collectorNumber: "041",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-041.jpg",
    },
    {
      id: "EB02-041_p1",
      artId: "EB02-041_p1",
      setCode: "EB02",
      collectorNumber: "041",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB02-041_p1.png",
    },
  ],
  cardType: "stage",
  color: ["purple"],
  rarity: "R",
  setId: "EB02",
  cost: 1,
  traits: ["Straw Hat Crew"],
  effect:
    '[On Play] If your Leader has the "Straw Hat Crew" type, draw 1 card.\n[Activate: Main] You may rest this Stage: If the number of DON!! cards on your field is equal to or less than the number on your opponent\'s field, up to 1 of your "Straw Hat Crew" type Characters gains +2 cost until the end of your opponent\'s next turn.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Straw Hat Crew",
            match: "exact",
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
        trigger: "activateMain",
        costs: [
          {
            cost: "restThisCard",
          },
        ],
        actions: [
          {
            action: "modifyCost",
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
                  value: "Straw Hat Crew",
                  match: "exact",
                },
              ],
            },
            value: 2,
            duration: "untilEndOfOpponentNextTurn",
            condition: {
              condition: "donFieldComparison",
              selfComparison: "lte",
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: eb02MerryGo041I18n,
};
