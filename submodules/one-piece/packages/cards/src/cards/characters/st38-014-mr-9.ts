import type { CharacterCard } from "@tcg/op-types";
import { st38Mr9014I18n } from "./st38-014-mr-9.i18n.ts";

export const st38Mr9014: CharacterCard = {
  id: "ST38-014",
  canonicalId: "ST38-014",
  slug: "mr-9/st38-014",
  name: "Mr.9",
  printings: [
    {
      id: "ST38-014",
      artId: "ST38-014",
      setCode: "ST38",
      collectorNumber: "014",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-014.png",
    },
    {
      id: "ST38-014_p1",
      artId: "ST38-014_p1",
      setCode: "ST38",
      collectorNumber: "014",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-014_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "C",
  setId: "ST38",
  cost: 4,
  power: 6000,
  counter: 1000,
  traits: ["Baroque Works"],
  attribute: "strike",
  i18n: st38Mr9014I18n,
};
