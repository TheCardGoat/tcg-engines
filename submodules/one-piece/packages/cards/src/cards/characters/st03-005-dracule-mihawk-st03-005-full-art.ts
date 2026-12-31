import type { CharacterCard } from "@tcg/op-types";
import { prb01DraculeMihawkSt03005FullArt005I18n } from "./st03-005-dracule-mihawk-st03-005-full-art.i18n.ts";

export const prb01DraculeMihawkSt03005FullArt005: CharacterCard = {
  id: "ST03-005",
  canonicalId: "ST03-005",
  slug: "dracule-mihawk-st03-005-full-art",
  name: "Dracule Mihawk",
  printings: [
    {
      id: "ST03-005",
      artId: "ST03-005",
      setCode: "ST03",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST03-005_p5.jpg",
      label: "Dracule Mihawk (ST03-005) (Full Art)",
    },
    {
      id: "ST03-005_p4",
      artId: "ST03-005_p4",
      setCode: "ST03",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST03-005_p4.jpg",
      label: "Dracule Mihawk (ST03-005) (Jolly Roger Foil)",
    },
    {
      id: "ST03-005_r2",
      artId: "ST03-005_r2",
      setCode: "ST03",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST03-005_r2.jpg",
    },
    {
      id: "ST03-005_p1",
      artId: "ST03-005_p1",
      setCode: "ST03",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST03-005_p1.png",
    },
    {
      id: "ST03-005_p5",
      artId: "ST03-005_p5",
      setCode: "ST03",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST03-005_p5.png",
    },
    {
      id: "ST03-005_r1",
      artId: "ST03-005_r1",
      setCode: "ST03",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST03-005_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST03",
  cost: 4,
  power: 5000,
  counter: 2000,
  traits: ["The Seven Warlords of the Sea"],
  attribute: "slash",
  effect: "[DON!! x1] [When Attacking] Draw 2 cards and trash 2 cards from your hand.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 2,
          },
        ],
      },
    ],
  },
  i18n: prb01DraculeMihawkSt03005FullArt005I18n,
};
