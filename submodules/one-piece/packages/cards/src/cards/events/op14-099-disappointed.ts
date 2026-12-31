import type { EventCard } from "@tcg/op-types";
import { op14eb04Disappointed099I18n } from "./op14-099-disappointed.i18n.ts";

export const op14eb04Disappointed099: EventCard = {
  id: "OP14-099",
  canonicalId: "OP14-099",
  slug: "disappointed",
  name: "Disappointed?",
  printings: [
    {
      id: "OP14-099",
      artId: "OP14-099",
      setCode: "OP14",
      collectorNumber: "099",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP14-099_EfmzbKq.jpg",
    },
    {
      id: "OP14-099_p1",
      artId: "OP14-099_p1",
      setCode: "OP14",
      collectorNumber: "099",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP14-099_p1.png",
    },
  ],
  cardType: "event",
  color: ["black"],
  rarity: "UC",
  setId: "OP14",
  cost: 1,
  trigger: "Activate this card's [Main] effect.",
  traits: ["The Seven Warlords of the Sea", "Baroque Works"],
  effect:
    '[Main] Look at 3 cards from the top of your deck; reveal up to 1 card with a type including "Baroque Works" other than [Disappointed?] and add it to your hand. Then, trash the rest.',
  effects: {
    effects: [
      {
        trigger: "main",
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
                filter: "excludeName",
                value: "Disappointed?",
              },
              { filter: "trait", value: "Baroque Works", match: "includes" },
            ],
            revealDestination: "hand",
            remainderPosition: "trash",
          },
        ],
      },
      { trigger: "trigger", actions: [{ action: "activateEffect", effectTrigger: "main" }] },
    ],
  },
  i18n: op14eb04Disappointed099I18n,
};
