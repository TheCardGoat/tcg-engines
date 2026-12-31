import type { CharacterCard } from "@tcg/op-types";
import { op02Jinbe033I18n } from "./op02-033-jinbe.i18n.ts";

export const op02Jinbe033: CharacterCard = {
  id: "OP02-033",
  canonicalId: "OP02-033",
  slug: "jinbe/op02-033",
  name: "Jinbe",
  printings: [
    {
      id: "OP02-033",
      artId: "OP02-033",
      setCode: "OP02",
      collectorNumber: "033",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-033.jpg",
    },
    {
      id: "OP02-033_p1",
      artId: "OP02-033_p1",
      setCode: "OP02",
      collectorNumber: "033",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-033_p1.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "C",
  setId: "OP02",
  cost: 2,
  power: 4000,
  counter: 1000,
  traits: ["FILM", "Fish-Man", "Straw Hat Crew"],
  attribute: "strike",
  i18n: op02Jinbe033I18n,
};
