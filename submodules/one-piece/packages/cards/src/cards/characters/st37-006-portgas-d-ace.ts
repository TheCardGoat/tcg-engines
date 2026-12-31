import type { CharacterCard } from "@tcg/op-types";
import { st37PortgasDAce006I18n } from "./st37-006-portgas-d-ace.i18n.ts";

export const st37PortgasDAce006: CharacterCard = {
  id: "ST37-006",
  canonicalId: "ST37-006",
  slug: "portgas-d-ace/st37-006",
  name: "Portgas.D.Ace",
  printings: [
    {
      id: "ST37-006",
      artId: "ST37-006",
      setCode: "ST37",
      collectorNumber: "006",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-006.png",
    },
    {
      id: "ST37-006_p1",
      artId: "ST37-006_p1",
      setCode: "ST37",
      collectorNumber: "006",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-006_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "ST37",
  cost: 8,
  power: 8000,
  traits: ["Alabasta", "Whitebeard Pirates"],
  attribute: "special",
  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)\n[On Play] Give up to 1 of your opponent's Characters −3000 power during this turn.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "onPlay",
        actions: [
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
            value: -3000,
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: st37PortgasDAce006I18n,
};
