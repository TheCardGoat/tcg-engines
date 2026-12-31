import type { CharacterCard } from "@tcg/op-types";
import { eb05Ulti032I18n } from "./eb05-032-ulti.i18n.ts";

export const eb05Ulti032: CharacterCard = {
  id: "EB05-032",
  canonicalId: "EB05-032",
  slug: "ulti/eb05-032",
  name: "Ulti",
  printings: [
    {
      id: "EB05-032",
      artId: "EB05-032",
      setCode: "EB05",
      collectorNumber: "032",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB05-032.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "C",
  setId: "EB05",
  cost: 4,
  power: 6000,
  counter: 1000,
  traits: ["Animal Kingdom Pirates"],
  attribute: "strike",
  i18n: eb05Ulti032I18n,
};
