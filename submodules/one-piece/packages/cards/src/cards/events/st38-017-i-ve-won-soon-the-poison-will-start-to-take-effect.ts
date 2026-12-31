import type { EventCard } from "@tcg/op-types";
import { st38IVeWonSoonThePoisonWillStartToTakeEffect017I18n } from "./st38-017-i-ve-won-soon-the-poison-will-start-to-take-effect.i18n.ts";

export const st38IVeWonSoonThePoisonWillStartToTakeEffect017: EventCard = {
  id: "ST38-017",
  canonicalId: "ST38-017",
  slug: "i-ve-won-soon-the-poison-will-start-to-take-effect/st38-017",
  name: "I've Won. Soon the Poison Will Start to Take Effect.",
  printings: [
    {
      id: "ST38-017",
      artId: "ST38-017",
      setCode: "ST38",
      collectorNumber: "017",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-017.png",
    },
    {
      id: "ST38-017_p1",
      artId: "ST38-017_p1",
      setCode: "ST38",
      collectorNumber: "017",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-017_p1.png",
    },
  ],
  cardType: "event",
  color: ["black"],
  rarity: "C",
  setId: "ST38",
  cost: 5,
  trigger: "Activate this card's [Main] effect.",
  traits: ["The Seven Warlords of the Sea", "Baroque Works"],
  effect:
    '[Main] K.O. up to 1 of your opponent\'s Characters with a cost of 5 or less. Then, K.O. up to 1 of your Characters with a type including "Baroque Works".',
  effects: {
    effects: [
      {
        trigger: "main",
        actions: [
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
          {
            action: "ko",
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
                  value: "Baroque Works",
                  match: "includes",
                },
              ],
            },
          },
        ],
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "activateEffect",
            effectTrigger: "main",
          },
        ],
      },
    ],
  },
  i18n: st38IVeWonSoonThePoisonWillStartToTakeEffect017I18n,
};
