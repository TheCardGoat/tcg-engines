import type { CharacterCard } from "@tcg/op-types";
import { st38Mr2BonKureiBentham010I18n } from "./st38-010-mr-2-bon-kurei-bentham.i18n.ts";

export const st38Mr2BonKureiBentham010: CharacterCard = {
  id: "ST38-010",
  canonicalId: "ST38-010",
  slug: "mr-2-bon-kurei-bentham/st38-010",
  name: "Mr.2.Bon.Kurei(Bentham)",
  printings: [
    {
      id: "ST38-010",
      artId: "ST38-010",
      setCode: "ST38",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-010.png",
    },
    {
      id: "ST38-010_p1",
      artId: "ST38-010_p1",
      setCode: "ST38",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-010_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "C",
  setId: "ST38",
  cost: 4,
  power: 2000,
  counter: 2000,
  traits: ["Baroque Works"],
  attribute: "strike",
  effect:
    '[On K.O.] Play up to 1 Character card with a type including "Baroque Works" and a cost of 5 or less from your hand.',
  effects: {
    effects: [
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
      },
    ],
  },
  i18n: st38Mr2BonKureiBentham010I18n,
};
