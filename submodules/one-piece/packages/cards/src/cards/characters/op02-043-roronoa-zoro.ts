import type { CharacterCard } from "@tcg/op-types";
import { op02RoronoaZoro043I18n } from "./op02-043-roronoa-zoro.i18n.ts";

export const op02RoronoaZoro043: CharacterCard = {
  id: "OP02-043",
  canonicalId: "OP02-043",
  slug: "roronoa-zoro/op02-043",
  name: "Roronoa Zoro",
  printings: [
    {
      id: "OP02-043",
      artId: "OP02-043",
      setCode: "OP02",
      collectorNumber: "043",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-043.jpg",
    },
    {
      id: "OP02-043_p1",
      artId: "OP02-043_p1",
      setCode: "OP02",
      collectorNumber: "043",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-043_p1.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "C",
  setId: "OP02",
  cost: 4,
  power: 6000,
  counter: 1000,
  traits: ["FILM", "Supernovas", "Straw Hat Crew"],
  attribute: "slash",
  i18n: op02RoronoaZoro043I18n,
};
