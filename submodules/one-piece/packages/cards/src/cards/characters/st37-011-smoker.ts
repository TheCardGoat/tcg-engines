import type { CharacterCard } from "@tcg/op-types";
import { st37Smoker011I18n } from "./st37-011-smoker.i18n.ts";

export const st37Smoker011: CharacterCard = {
  id: "ST37-011",
  canonicalId: "ST37-011",
  slug: "smoker/st37-011",
  name: "Smoker",
  printings: [
    {
      id: "ST37-011",
      artId: "ST37-011",
      setCode: "ST37",
      collectorNumber: "011",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-011.png",
    },
    {
      id: "ST37-011_p1",
      artId: "ST37-011_p1",
      setCode: "ST37",
      collectorNumber: "011",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-011_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST37",
  cost: 6,
  power: 8000,
  counter: 1000,
  traits: ["Alabasta", "Navy"],
  attribute: "special",
  i18n: st37Smoker011I18n,
};
