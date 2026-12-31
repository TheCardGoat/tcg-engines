import type { CharacterCard } from "@tcg/op-types";
import { op10SanjuanWolf084I18n } from "./op10-084-sanjuan-wolf.i18n.ts";

export const op10SanjuanWolf084: CharacterCard = {
  id: "OP10-084",
  canonicalId: "OP10-084",
  slug: "sanjuan-wolf",
  name: "Sanjuan.Wolf",
  printings: [
    {
      id: "OP10-084",
      artId: "OP10-084",
      setCode: "OP10",
      collectorNumber: "084",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-084.jpg",
    },
    {
      id: "OP10-084_r1",
      artId: "OP10-084_r1",
      setCode: "OP10",
      collectorNumber: "084",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-084_r1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "C",
  setId: "OP10",
  cost: 5,
  power: 7000,
  counter: 1000,
  traits: ["Giant", "Blackbeard Pirates"],
  attribute: "special",
  i18n: op10SanjuanWolf084I18n,
};
