import type { CharacterCard } from "@tcg/op-types";
import { st38Mr0Crocodile008I18n } from "./st38-008-mr-0-crocodile.i18n.ts";

export const st38Mr0Crocodile008: CharacterCard = {
  id: "ST38-008",
  canonicalId: "ST38-008",
  slug: "mr-0-crocodile/st38-008",
  name: "Mr.0(Crocodile)",
  printings: [
    {
      id: "ST38-008",
      artId: "ST38-008",
      setCode: "ST38",
      collectorNumber: "008",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-008.png",
    },
    {
      id: "ST38-008_p1",
      artId: "ST38-008_p1",
      setCode: "ST38",
      collectorNumber: "008",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-008_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "SR",
  setId: "ST38",
  cost: 7,
  power: 7000,
  traits: ["The Seven Warlords of the Sea", "Baroque Works"],
  attribute: "special",
  effect:
    '[On Play]/[On K.O.] Choose one:\n• Play up to 1 Character card with a type including "Baroque Works" and a cost of 5 or less from your trash.\n• K.O. up to 1 of your opponent\'s Characters with a cost of 5 or less.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "choice",
            options: [
              [
                {
                  action: "play",
                  source: {
                    player: "self",
                    zone: "trash",
                  },
                  count: {
                    amount: 1,
                    upTo: true,
                  },
                  filters: [
                    {
                      filter: "cost",
                      comparison: "lte",
                      value: 5,
                    },
                    {
                      filter: "trait",
                      value: "Baroque Works",
                      match: "includes",
                    },
                    {
                      filter: "cardCategory",
                      value: "character",
                    },
                  ],
                },
              ],
              [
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
                        value: 5,
                      },
                    ],
                  },
                },
              ],
            ],
          },
        ],
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "choice",
            options: [
              [
                {
                  action: "play",
                  source: {
                    player: "self",
                    zone: "trash",
                  },
                  count: {
                    amount: 1,
                    upTo: true,
                  },
                  filters: [
                    {
                      filter: "cost",
                      comparison: "lte",
                      value: 5,
                    },
                    {
                      filter: "trait",
                      value: "Baroque Works",
                      match: "includes",
                    },
                    {
                      filter: "cardCategory",
                      value: "character",
                    },
                  ],
                },
              ],
              [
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
                        value: 5,
                      },
                    ],
                  },
                },
              ],
            ],
          },
        ],
      },
    ],
  },
  i18n: st38Mr0Crocodile008I18n,
};
