import type { CharacterCard } from "@tcg/op-types";
import { pMonkeyDLuffy022I18n } from "./p-022-monkey-d-luffy.i18n.ts";
export const pMonkeyDLuffy022: CharacterCard = {
  id: "P-022",
  canonicalId: "P-022",
  slug: "monkey-d-luffy/p-022",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "P-022",
      artId: "P-022",
      setCode: "P",
      collectorNumber: "022",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-022.png",
    },
    {
      id: "P-022_p1",
      artId: "P-022_p1",
      setCode: "P",
      collectorNumber: "022",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-022_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "P",
  setId: "P",
  cost: 4,
  power: 6000,
  counter: 1000,
  traits: ["FILM", "Supernovas", "Straw Hat Crew"],
  attribute: "strike",
  i18n: pMonkeyDLuffy022I18n,
};
