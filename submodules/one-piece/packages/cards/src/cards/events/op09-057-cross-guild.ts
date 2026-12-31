import type { EventCard } from "@tcg/op-types";
import { op09CrossGuild057I18n } from "./op09-057-cross-guild.i18n.ts";

export const op09CrossGuild057: EventCard = {
  id: "OP09-057",
  canonicalId: "OP09-057",
  slug: "cross-guild",
  name: "Cross Guild",
  printings: [
    {
      id: "OP09-057",
      artId: "OP09-057",
      setCode: "OP09",
      collectorNumber: "057",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-057.jpg",
    },
    {
      id: "OP09-057_r1",
      artId: "OP09-057_r1",
      setCode: "OP09",
      collectorNumber: "057",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-057_r1_Ert5om6.jpg",
      label: "Cross Guild (Reprint)",
    },
    {
      id: "OP09-057_r2",
      artId: "OP09-057_r2",
      setCode: "OP09",
      collectorNumber: "057",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-057_r2.jpg",
    },
    {
      id: "OP09-057_p2",
      artId: "OP09-057_p2",
      setCode: "OP09",
      collectorNumber: "057",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-057_p2.png",
    },
  ],
  cardType: "event",
  color: ["blue"],
  rarity: "R",
  setId: "OP09",
  cost: 1,
  trigger: "Activate this card's [Main] effect.",
  traits: ["Cross Guild"],
  effect:
    '[Main] Look at 4 cards from the top of your deck; reveal up to 1 "Cross Guild" type card and add it to your hand. Then, place the rest at the bottom of your deck in any order.',
  effects: {
    effects: [
      {
        trigger: "main",
        actions: [
          {
            action: "search",
            lookCount: 4,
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
                value: "Cross Guild",
                match: "exact",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
      },
      {
        trigger: "trigger",
        actions: [{ action: "activateEffect", effectTrigger: "main" }],
      },
    ],
  },
  i18n: op09CrossGuild057I18n,
};
