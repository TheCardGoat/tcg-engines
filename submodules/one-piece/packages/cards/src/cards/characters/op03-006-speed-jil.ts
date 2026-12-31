import type { CharacterCard } from "@tcg/op-types";
import { op03SpeedJil006I18n } from "./op03-006-speed-jil.i18n.ts";

export const op03SpeedJil006: CharacterCard = {
  id: "OP03-006",
  canonicalId: "OP03-006",
  slug: "speed-jil/op03-006",
  name: "Speed Jil",
  printings: [
    {
      id: "OP03-006",
      artId: "OP03-006",
      setCode: "OP03",
      collectorNumber: "006",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-006_tqFRtL6.jpg",
    },
    {
      id: "OP03-006_p1",
      artId: "OP03-006_p1",
      setCode: "OP03",
      collectorNumber: "006",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-006_p1.jpg",
    },
    {
      id: "OP03-006_r1",
      artId: "OP03-006_r1",
      setCode: "OP03",
      collectorNumber: "006",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-006_r1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "OP03",
  cost: 4,
  power: 6000,
  counter: 1000,
  traits: ["Whitebeard Pirates"],
  attribute: "slash",
  i18n: op03SpeedJil006I18n,
};
