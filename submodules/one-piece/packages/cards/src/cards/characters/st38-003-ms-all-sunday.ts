import type { CharacterCard } from "@tcg/op-types";
import { st38MsAllSunday003I18n } from "./st38-003-ms-all-sunday.i18n.ts";

export const st38MsAllSunday003: CharacterCard = {
  id: "ST38-003",
  canonicalId: "ST38-003",
  slug: "ms-all-sunday/st38-003",
  name: "Ms. All Sunday",
  printings: [
    {
      id: "ST38-003",
      artId: "ST38-003",
      setCode: "ST38",
      collectorNumber: "003",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-003.png",
    },
    {
      id: "ST38-003_p1",
      artId: "ST38-003_p1",
      setCode: "ST38",
      collectorNumber: "003",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-003_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "SR",
  setId: "ST38",
  cost: 5,
  power: 6000,
  traits: ["Baroque Works"],
  attribute: "strike",
  effect:
    '[On Play] Your opponent trashes 1 card from their hand.\n[On K.O.] Play up to 1 Character card with a type including "Baroque Works" and a cost of 5 or less other than [Ms. All Sunday] from your hand. Then, give up to 1 of your opponent\'s Characters −2000 power during this turn.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "trashFromHand",
            player: "opponent",
            amount: 1,
          },
        ],
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand",
            },
            count: {
              amount: 1,
              upTo: true,
            },
            filters: [
              {
                filter: "excludeName",
                value: "Ms. All Sunday",
              },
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
          {
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: -2000,
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: st38MsAllSunday003I18n,
};
