import type { CharacterCard } from "@tcg/op-types";
import { prb02SaboP073PirateFoil073I18n } from "./p-073-sabo-p-073-pirate-foil.i18n.ts";

export const prb02SaboP073PirateFoil073: CharacterCard = {
  id: "P-073",
  canonicalId: "P-073",
  slug: "sabo-p-073-pirate-foil",
  name: "Sabo",
  printings: [
    {
      id: "P-073",
      artId: "P-073",
      setCode: "P",
      collectorNumber: "073",
      rarity: "P",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/P-073_r1_KXa64g5.jpg",
      label: "Sabo - P-073 (Pirate Foil)",
    },
    {
      id: "P-073_r1",
      artId: "P-073_r1",
      setCode: "P",
      collectorNumber: "073",
      rarity: "P",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/P-073_r1.jpg",
    },
    {
      id: "P-073_p1",
      artId: "P-073_p1",
      setCode: "P",
      collectorNumber: "073",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-073_p1.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "P",
  setId: "P",
  cost: 5,
  power: 5000,
  counter: 2000,
  traits: ["Dressrosa", "Revolutionary Army"],
  attribute: "special",
  effect:
    "[Activate: Main] [Once Per Turn] You may add 1 card from the top or bottom of your Life cards to your hand: This Character gains +1000 power during this turn.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "addLifeToHand",
            amount: 1,
            position: "choice",
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            value: 1000,
            duration: "thisTurn",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: prb02SaboP073PirateFoil073I18n,
};
