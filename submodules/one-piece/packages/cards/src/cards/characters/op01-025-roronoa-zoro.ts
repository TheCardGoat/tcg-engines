import type { CharacterCard } from "@tcg/op-types";
import { op01RoronoaZoro025I18n } from "./op01-025-roronoa-zoro.i18n.ts";

export const op01RoronoaZoro025: CharacterCard = {
  id: "OP01-025",
  canonicalId: "OP01-025",
  slug: "roronoa-zoro/op01-025",
  name: "Roronoa Zoro",
  printings: [
    {
      id: "OP01-025",
      artId: "OP01-025",
      setCode: "OP01",
      collectorNumber: "025",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-025.jpg",
    },
    {
      id: "OP01-025_p1",
      artId: "OP01-025_p1",
      setCode: "OP01",
      collectorNumber: "025",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-025_p1.jpg",
    },
    {
      id: "OP01-025_p2",
      artId: "OP01-025_p2",
      setCode: "OP01",
      collectorNumber: "025",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-025_p2.png",
    },
    {
      id: "OP01-025_p3",
      artId: "OP01-025_p3",
      setCode: "OP01",
      collectorNumber: "025",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-025_p3.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "SR",
  setId: "OP01",
  cost: 3,
  power: 5000,
  traits: ["Supernovas", "Straw Hat Crew"],
  attribute: "slash",
  effect: "[Rush] (This card can attack on the turn in which it is played.)",
  effects: {
    keywords: ["rush"],
  },
  i18n: op01RoronoaZoro025I18n,
};
