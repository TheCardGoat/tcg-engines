import type { EventCard } from "@tcg/op-types";
import { op09GumGumGiant078I18n } from "./op09-078-gum-gum-giant.i18n.ts";

export const op09GumGumGiant078: EventCard = {
  id: "OP09-078",
  canonicalId: "OP09-078",
  slug: "gum-gum-giant",
  name: "Gum-Gum Giant",
  printings: [
    {
      id: "OP09-078",
      artId: "OP09-078",
      setCode: "OP09",
      collectorNumber: "078",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-078.jpg",
    },
    {
      id: "OP09-078_p1",
      artId: "OP09-078_p1",
      setCode: "OP09",
      collectorNumber: "078",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-078_p1_QtJ1DiN.jpg",
      label: "Gum-Gum Giant (Manga)",
    },
    {
      id: "OP09-078_r1",
      artId: "OP09-078_r1",
      setCode: "OP09",
      collectorNumber: "078",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-078_r1.jpg",
    },
    {
      id: "OP09-078_p2",
      artId: "OP09-078_p2",
      setCode: "OP09",
      collectorNumber: "078",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-078_p2.png",
    },
  ],
  cardType: "event",
  color: ["purple"],
  rarity: "R",
  setId: "OP09",
  cost: 1,
  traits: ["The Four Emperors", "Straw Hat Crew"],
  effect:
    '[Counter] DON!! −2, You may trash 1 card from your hand: If your Leader has the "Straw Hat Crew" type, up to 1 of your Leader or Character cards gains +4000 power during this battle. Then, draw 2 cards.',
  effects: {
    effects: [
      {
        trigger: "counter",
        costs: [
          {
            cost: "returnDon",
            amount: 2,
          },
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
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
            },
            value: 4000,
            duration: "thisBattle",
            condition: {
              condition: "leaderTrait",
              trait: "Straw Hat Crew",
              match: "exact",
            },
          },
          {
            action: "draw",
            player: "self",
            amount: 2,
            condition: {
              condition: "leaderTrait",
              trait: "Straw Hat Crew",
              match: "exact",
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op09GumGumGiant078I18n,
};
