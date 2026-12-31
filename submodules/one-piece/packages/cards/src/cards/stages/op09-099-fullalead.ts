import type { StageCard } from "@tcg/op-types";
import { op09Fullalead099I18n } from "./op09-099-fullalead.i18n.ts";

export const op09Fullalead099: StageCard = {
  id: "OP09-099",
  canonicalId: "OP09-099",
  slug: "fullalead",
  name: "Fullalead",
  printings: [
    {
      id: "OP09-099",
      artId: "OP09-099",
      setCode: "OP09",
      collectorNumber: "099",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-099.jpg",
    },
    {
      id: "OP09-099_r1",
      artId: "OP09-099_r1",
      setCode: "OP09",
      collectorNumber: "099",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-099_r1.png",
    },
  ],
  cardType: "stage",
  color: ["black"],
  rarity: "C",
  setId: "OP09",
  cost: 1,
  traits: ["Blackbeard Pirates"],
  effect:
    '[Activate: Main] You may trash 1 card from your hand and rest this Stage: Look at 3 cards from the top of your deck; reveal up to 1 "Blackbeard Pirates" type card and add it to your hand. Then, place the rest at the bottom of your deck in any order.',
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
          {
            cost: "restThisCard",
          },
        ],
        actions: [
          {
            action: "search",
            lookCount: 3,
            source: {
              player: "self",
              zone: "deck",
            },
            revealCount: {
              amount: 1,
              upTo: true,
            },
            revealFilters: [
              {
                filter: "trait",
                value: "Blackbeard Pirates",
                match: "exact",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op09Fullalead099I18n,
};
