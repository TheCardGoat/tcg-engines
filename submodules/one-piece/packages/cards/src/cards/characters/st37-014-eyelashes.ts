import type { CharacterCard } from "@tcg/op-types";
import { st37Eyelashes014I18n } from "./st37-014-eyelashes.i18n.ts";

export const st37Eyelashes014: CharacterCard = {
  id: "ST37-014",
  canonicalId: "ST37-014",
  slug: "eyelashes/st37-014",
  name: "Eyelashes",
  printings: [
    {
      id: "ST37-014",
      artId: "ST37-014",
      setCode: "ST37",
      collectorNumber: "014",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-014.png",
    },
    {
      id: "ST37-014_p1",
      artId: "ST37-014_p1",
      setCode: "ST37",
      collectorNumber: "014",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-014_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST37",
  cost: 1,
  power: 1000,
  counter: 1000,
  traits: ["Animal", "Alabasta"],
  attribute: "strike",
  effect:
    "If you only have {Alabasta} type Characters, this Character gains [Blocker].\n(After your opponent declares an attack, you may rest this card to make it the new target of the attack.)",
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "compound",
            operator: "and",
            conditions: [
              {
                condition: "zoneCount",
                player: "self",
                zone: "character",
                comparison: "gte",
                value: 1,
              },
              {
                condition: "zoneCount",
                player: "self",
                zone: "character",
                comparison: "eq",
                value: 0,
                filters: [
                  {
                    filter: "trait",
                    value: "Alabasta",
                    match: "exact",
                    negate: true,
                  },
                ],
              },
            ],
          },
        ],
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            keyword: "blocker",
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: st37Eyelashes014I18n,
};
